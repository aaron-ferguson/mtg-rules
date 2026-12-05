"""Parse tournament policy PDFs (MTR, IPG) into TOC-validated sections of markdown.

Uses pdftotext -layout so bullets, indentation and tables survive, then converts
each section's lines to light markdown. Text is never reworded: only line wraps
are joined, bullets become "- ", and tables are kept as preformatted blocks.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

from extract import hyphen_fixes, pdftotext, repair_hyphens

PAGE = "<<PAGE>>"
TERMINAL = re.compile(r"[.:;!?”\")]$")
TOC_RE = re.compile(r"^\s*(\d{1,2}(?:\.\d{1,2})?)\.?\s+(\S.*?)\s*\.{3,}\s*\d+\s*$")
TOC_APPX_RE = re.compile(r"^\s*(?:Appendix|APPENDIX)\s+([A-Z])\s*[—–-]\s*(.+?)\s*(?:\.{3,}\s*\d+)?\s*$")
HEAD_RE = re.compile(r"^(\d{1,2}(?:\.\d{1,2})?)\.?\s+(\S.*?)(?:\s{4,}(\S.*))?$")
APPX_RE = re.compile(r"^(?:Appendix|APPENDIX)\s+([A-Z])\s*[—–:-]\s*(.+?)\s*$")


@dataclass
class Section:
    id: str              # "3.4", "3", "A" (appendix), "intro"
    title: str
    extra: str = ""      # right-aligned text on heading line (IPG penalty)
    lines: list[str] = field(default_factory=list)
    markdown: str = ""


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", s.lower())


def _pages(pdf: Path) -> list[list[str]]:
    text = pdftotext(pdf, layout=True)
    text, _ = repair_hyphens(text, hyphen_fixes(pdf))
    pages = []
    for page in text.split("\f"):
        lines = [l.rstrip() for l in page.split("\n")]
        # drop page numbers and trademark footers
        lines = [
            l for l in lines
            if not re.fullmatch(r"\s*\d{1,3}\s*", l)
            and "All trademarks are property of Wizards" not in l
        ]
        while lines and not lines[-1].strip():
            lines.pop()
        nonblank = [l for l in lines if l.strip() and not HEAD_RE.match(l.strip()) and not APPX_RE.match(l.strip())]
        indent = min((len(l) - len(l.lstrip()) for l in nonblank), default=0)
        out = []
        for l in lines:
            lead = len(l) - len(l.lstrip())
            out.append(l[min(lead, indent):])
        pages.append(out)
    return pages


def parse(pdf: Path, title_line_count: int = 2) -> dict:
    pages = _pages(pdf)
    lines: list[str] = []
    for p in pages:
        lines.extend(p)
        lines.append(PAGE)
    full = "\n".join(lines)
    m = re.search(r"(?:Effective|Updated)\s+(\w+ \d{1,2}, \d{4})", full)
    effective = m.group(1) if m else "unknown"

    # ---- table of contents
    toc: list[tuple[str, str]] = []
    toc_idx = [i for i, l in enumerate(lines) if TOC_RE.match(l) or (TOC_APPX_RE.match(l) and "...." in l)]
    for i in toc_idx:
        l = lines[i]
        if (m := TOC_RE.match(l)):
            toc.append((m.group(1), m.group(2)))
        elif (m := TOC_APPX_RE.match(l)):
            toc.append((m.group(1), m.group(2)))
    toc_start, toc_end = toc_idx[0], toc_idx[-1]
    # IPG-style TOC numbers on their own line: "1." newline "General Philosophy ....."
    toc = [t for t in toc if not re.fullmatch(r"\d", t[1])]
    toc = _dedupe(toc)

    # ---- body
    pre = [l for l in lines[title_line_count:toc_start] if l != PAGE]
    # drop "CONTENTS" heading and anything that is pure TOC
    pre = [l for l in pre if l.strip().upper() not in {"CONTENTS", "TABLE OF CONTENTS"} and "....." not in l]
    body = lines[toc_end + 1 :]

    sections: list[Section] = []
    intro_lines = [l for l in pre if l.strip()]
    if intro_lines:
        sections.append(Section("intro", "Introduction", lines=pre))
    expected = [t[0] for t in toc]
    titles = dict(toc)
    pos = 0
    cur: Section | None = sections[-1] if sections else None
    for l in body:
        s = l.strip()
        if pos < len(expected):
            want = expected[pos]
            m = HEAD_RE.match(s) if want[0].isdigit() else APPX_RE.match(s)
            if m and m.group(1) == want and norm(m.group(2))[:12] == norm(titles[want])[:12]:
                extra = m.group(3) if want[0].isdigit() and m.lastindex and m.lastindex >= 3 and m.group(3) else ""
                cur = Section(want, titles[want], extra.strip())
                sections.append(cur)
                pos += 1
                continue
            # centered "Introduction" before first numbered section (MTR)
            if s.lower() == "introduction" and (cur is None or cur.id == "intro"):
                if cur is not None:
                    continue
                cur = Section("intro", "Introduction")
                sections.append(cur)
                continue
        if cur is not None:
            cur.lines.append(l)
    missing = expected[pos:]
    if missing:
        raise ValueError(f"{pdf.name}: headings not found in body: {missing[:5]} (total {len(missing)})")
    for sec in sections:
        sec.markdown = to_markdown(sec.lines)
    return {"effective": effective, "toc": toc, "sections": sections}


def _dedupe(toc):
    seen, out = set(), []
    for k, v in toc:
        if k not in seen:
            seen.add(k)
            out.append((k, v))
    return out


BULLET_RE = re.compile(r"^(\s*)[•●▪o]\s+(\S.*)$")
ITEM_RE = re.compile(r"^(\s*)((?:[A-Z]|\d{1,2})\.)\s+(\S.*)$")
TABLE_ROW = re.compile(r"\S\s{4,}\S")


TWO_COL = re.compile(r"^(\s*[•●]\s+\S.*?)\s{3,}([•●]\s+\S.*)$")


def unfold_columns(lines: list[str]) -> list[str]:
    """Two-column bullet lists (MTR set/banned lists) are read row-wise by pdftotext -layout.
    Re-emit each run as the left column followed by the right column (document order)."""
    out: list[str] = []
    i, n = 0, len(lines)
    while i < n:
        if not TWO_COL.match(lines[i]):
            out.append(lines[i])
            i += 1
            continue
        m = TWO_COL.match(lines[i])
        col = len(lines[i]) - len(m.group(2))
        left_indent = len(lines[i]) - len(lines[i].lstrip())
        left: list[str] = []
        right: list[str] = []
        while i < n and lines[i] != PAGE and lines[i].strip():
            l = lines[i]
            lead = len(l) - len(l.lstrip())
            if lead >= col - 2:          # right column only (item or continuation)
                right.append(" " * left_indent + l.strip() if l.strip().startswith(("•", "●")) else " " * (left_indent + 4) + l.strip())
            elif lead > left_indent + 1 and not l.strip().startswith(("•", "●")) and len(l) < col:
                left.append(l)           # left-column continuation
            elif lead <= left_indent + 1 and not l.strip().startswith(("•", "●")):
                break                    # list ended
            else:
                left.append(l[:col].rstrip())
                if len(l) > col and l[col:].strip():
                    r = l[col:].strip()
                    right.append(" " * left_indent + r if r.startswith(("•", "●")) else " " * (left_indent + 4) + r)
            i += 1
        out.extend(left + right)
    return out


def to_markdown(lines: list[str]) -> str:
    """Join wrapped lines into paragraphs, keep bullets/items/tables. Content is verbatim."""
    lines = unfold_columns(list(lines))
    # pdftotext -layout sometimes emits bullets on lines of their own ("•" then text below);
    # with -layout that is rare, so treat a lone bullet as prefix of the next nonblank line.
    blocks: list[dict] = []   # {"type": p|li|item|table|h, "text":..., "indent":n}
    last_page_break = False

    def cur():
        return blocks[-1] if blocks else None

    i = 0
    n = len(lines)
    while i < n:
        raw = lines[i]
        i += 1
        if raw == PAGE:
            last_page_break = True
            b = cur()
            if b and b["type"] != "table" and TERMINAL.search(b.get("text", "")):
                b["closed"] = True
            continue
        if not raw.strip():
            if cur() and cur()["type"] != "table":
                cur()["closed"] = True
            elif cur() and cur()["type"] == "table":
                cur()["blank"] = True
            continue
        lead = len(raw) - len(raw.lstrip())
        s = raw.strip()
        if s in {"•", "●"}:
            # lone bullet: merge with following nonblank line
            while i < n and (not lines[i].strip() or lines[i] == PAGE):
                i += 1
            if i < n:
                lines[i] = " " * lead + "• " + lines[i].strip()
            continue
        b = cur()
        mb = BULLET_RE.match(raw)
        mi = ITEM_RE.match(raw)
        is_table = bool(TABLE_ROW.search(s)) and not mb
        if is_table:
            if b and b["type"] == "table":
                b["rows"].append(raw)
            else:
                blocks.append({"type": "table", "rows": [raw]})
            last_page_break = False
            continue
        if b and b["type"] == "table" and not b.get("blank") and len(b["rows"]) >= 1 and lead > 0:
            b["rows"].append(raw)
            continue
        if mb:
            blocks.append({"type": "li", "text": mb.group(2), "indent": len(mb.group(1))})
        elif mi and (not b or b.get("closed") or b["type"] in {"li", "item"} or TERMINAL.search(b.get("text", ""))):
            blocks.append({"type": "item", "text": f"{mi.group(2)} {mi.group(3)}", "indent": len(mi.group(1))})
        elif (
            b
            and b["type"] in {"p", "li", "item"}
            and not b.get("closed")
            and (b["type"] == "p" or lead > b["indent"])
            and not (b["type"] == "p" and TERMINAL.search(b["text"]) and _short_title(s))
        ):
            b["text"] = _join(b["text"], s)
        elif (
            b
            and b["type"] in {"p", "li", "item"}
            and last_page_break
            and not b.get("heading")
            and not TERMINAL.search(b["text"])
            and (b["type"] == "p" or s[0].islower())
        ):
            # paragraph continues across a page break
            b["text"] = _join(b["text"], s)
            b.pop("closed", None)
        else:
            heading = _short_title(s)
            blocks.append({"type": "p", "text": s, "indent": lead, "heading": heading, "closed": heading})
        last_page_break = False

    out: list[str] = []
    prev_type = None
    for k, b in enumerate(blocks):
        if b["type"] == "table":
            rows = b["rows"]
            if len(rows) == 1 and not TABLE_ROW.search(rows[0].strip()[:0] + rows[0].strip()):
                out.append(rows[0].strip())
            else:
                ind = min(len(r) - len(r.lstrip()) for r in rows)
                out.append("```text\n" + "\n".join(r[ind:] for r in rows) + "\n```")
            prev_type = "table"
            continue
        text = b["text"]
        if b["type"] == "p" and (b.get("heading") or _is_subheading(text, blocks, k)):
            out.append(f"**{text}**")
            prev_type = "h"
            continue
        if b["type"] == "li":
            pad = "  " if b["indent"] > 4 and prev_type == "li" and _deeper(blocks, k) else ""
            line = f"{pad}- {text}"
            if prev_type in {"li"}:
                out[-1] += "\n" + line
            else:
                out.append(line)
        elif b["type"] == "item":
            if prev_type == "item":
                out[-1] += "\n" + text
            else:
                out.append(text)
        else:
            out.append(text)
        prev_type = b["type"]
    return "\n\n".join(out).strip() + "\n"


def _short_title(s: str) -> bool:
    return len(s) <= 45 and len(s.split()) <= 6 and s[0].isupper() and not TERMINAL.search(s) and not s.endswith(",")


def _deeper(blocks, k):
    prev = [b for b in blocks[:k] if b["type"] == "li"]
    return bool(prev) and blocks[k]["indent"] > prev[0]["indent"]


def _is_subheading(text: str, blocks, k) -> bool:
    if len(text) > 45 or TERMINAL.search(text) or text.endswith(","):
        return False
    words = text.split()
    if len(words) > 6:
        return False
    nxt = blocks[k + 1] if k + 1 < len(blocks) else None
    return nxt is not None and text[0].isupper()


def _join(a: str, b: str) -> str:
    if a.endswith(("—", "/")) or (a.endswith("-") and not a.endswith(" -")):
        return a + b
    return a + " " + b


if __name__ == "__main__":
    import sys

    r = parse(Path(sys.argv[1]))
    print("effective", r["effective"], "toc", len(r["toc"]))
    for s in r["sections"]:
        print(s.id, "|", s.title, "|", s.extra, "|", len(s.markdown))
