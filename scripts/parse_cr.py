"""Parse the Comprehensive Rules into sections, rules, subrules and glossary entries."""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

from extract import clean_pdf_text

SKIP_LETTERS = "lo"  # CR subrules skip l and o
LETTERS = [c for c in "abcdefghijklmnopqrstuvwxyz" if c not in SKIP_LETTERS]


@dataclass
class Para:
    id: str            # "100.1", "100.1a", "100" (rule heading) or "1" (section)
    kind: str          # section | rule | numbered | lettered
    title: str = ""    # for section / rule headings
    lines: list[str] = field(default_factory=list)  # first line = rule text, "Example: ..." lines follow

    @property
    def text(self) -> str:
        return "\n".join(self.lines)


SECTION_RE = re.compile(r"^(\d)\. (\S.*)$")
RULE_RE = re.compile(r"^(\d{3})\. (\S.*)$")
# The source has occasional punctuation typos ("606.5 If", "119.1d. In"), so the
# trailing period is optional; sequence checks below guard against cross-references.
NUMBERED_RE = re.compile(r"^(\d{3})\.(\d+)\.? (.*)$")
LETTERED_RE = re.compile(r"^(\d{3})\.(\d+)([a-z])\.? (.*)$")


def next_letter(cur: str | None) -> str:
    if cur is None:
        return "a"
    # multi-letter subrules aren't used in current CR, but guard anyway
    i = LETTERS.index(cur[-1])
    return LETTERS[i + 1] if i + 1 < len(LETTERS) else cur + "a"


class CRParseError(Exception):
    pass


def parse(pdf: Path):
    text, hyphen_repairs = clean_pdf_text(pdf)
    lines = [l.rstrip() for l in text.split("\n")]

    m = re.search(r"These rules are effective as of (\w+ \d+, \d{4})", text)
    effective = m.group(1) if m else "unknown"

    # body starts at the 2nd "1. Game Concepts" (first is the TOC)
    starts = [i for i, l in enumerate(lines) if l == "1. Game Concepts"]
    gloss = [i for i, l in enumerate(lines) if l == "Glossary"]
    credits = [i for i, l in enumerate(lines) if l == "Credits"]
    toc = {m.group(1): m.group(2) for l in lines[: starts[1]] if (m := RULE_RE.match(l.strip()))}
    body = lines[starts[1] : gloss[-1]]
    glossary_lines = lines[gloss[-1] + 1 : credits[-1]]

    paras: list[Para] = []
    warnings: list[str] = []
    section = None
    rule = None       # "100"
    num = 0           # last numbered subrule
    letter = None     # last letter under num
    expected_section = 1

    def add_cont(line: str):
        cur = paras[-1]
        if line.startswith("Example:"):
            cur.lines.append(line)
        else:
            prev = cur.lines[-1]
            sep = "" if prev.endswith(("—", "-", "/")) and not prev.endswith(" -") else " "
            cur.lines[-1] = prev + sep + line

    for raw in body:
        line = raw.strip()
        if not line:
            continue
        m = SECTION_RE.match(line)
        if m and int(m.group(1)) == expected_section and len(line) < 50:
            section = m.group(1)
            expected_section += 1
            paras.append(Para(section, "section", m.group(2)))
            continue
        m = RULE_RE.match(line)
        if m and section and m.group(1)[0] == section and (rule is None or int(m.group(1)) > int(rule)) and len(line) < 70:
            rule = m.group(1)
            num, letter = 0, None
            paras.append(Para(rule, "rule", m.group(2)))
            continue
        m = NUMBERED_RE.match(line)
        if m and m.group(1) == rule:
            n = int(m.group(2))
            if n == num + 1 or (n > num and not _looks_like_xref(paras)):
                if n != num + 1:
                    warnings.append(f"gap: {rule}.{num} -> {rule}.{n}")
                num, letter = n, None
                paras.append(Para(f"{rule}.{n}", "numbered", lines=[m.group(3)]))
                continue
        m = LETTERED_RE.match(line)
        if m and m.group(1) == rule:
            n, let = int(m.group(2)), m.group(3)
            if n == num and let == next_letter(letter):
                letter = let
                paras.append(Para(f"{rule}.{n}{let}", "lettered", lines=[m.group(4)]))
                continue
            if n == num and letter and let > letter and not _looks_like_xref(paras):
                warnings.append(f"letter gap: {rule}.{n}{letter} -> {let}")
                letter = let
                paras.append(Para(f"{rule}.{n}{let}", "lettered", lines=[m.group(4)]))
                continue
        if not paras:
            raise CRParseError(f"text before first section: {line!r}")
        add_cont(line)

    parsed_rules = {p.id: p.title for p in paras if p.kind == "rule"}
    if parsed_rules != toc:
        missing = set(toc) - set(parsed_rules)
        extra = set(parsed_rules) - set(toc)
        raise CRParseError(f"rule headings differ from TOC: missing={sorted(missing)} extra={sorted(extra)}")
    glossary = parse_glossary(glossary_lines)
    return {
        "effective": effective,
        "paras": paras,
        "glossary": glossary,
        "warnings": warnings,
        "hyphen_repairs": hyphen_repairs,
    }


def _looks_like_xref(paras: list[Para]) -> bool:
    prev = paras[-1].lines[-1] if paras and paras[-1].lines else ""
    return bool(re.search(r"(rules?|and|or|see|See|,)\s*$", prev))


TERM_END = re.compile(r"[.”)\]]$")


def parse_glossary(lines: list[str]) -> list[dict]:
    """Glossary = Term line, then definition lines. A term line follows a line that
    ends a sentence, is short, and does not itself end with a period."""
    entries: list[dict] = []
    prev_ended = True
    for raw in lines:
        line = raw.strip()
        if not line:
            prev_ended = True
            continue
        is_term = (
            prev_ended
            and len(line) <= 60
            and not TERM_END.search(line)
            and not re.match(r"^\d+\. ", line)
            and not line.startswith(("See ", "Example"))
        )
        if is_term or not entries:
            entries.append({"term": line, "lines": []})
        else:
            defn = entries[-1]["lines"]
            if not defn or re.match(r"^\d+\. ", line) or line.startswith("Example:"):
                defn.append(line)
            else:
                sep = "" if defn[-1].endswith(("—", "-", "/")) else " "
                defn[-1] = defn[-1] + sep + line
        prev_ended = bool(TERM_END.search(line)) or is_term
        # a term line is followed by its definition, never by another term
        if is_term:
            prev_ended = False
    for e in entries:
        e["text"] = "\n".join(e.pop("lines"))
    return entries


if __name__ == "__main__":
    import sys

    r = parse(Path(sys.argv[1]))
    paras = r["paras"]
    print("effective", r["effective"], "hyphen repairs", r["hyphen_repairs"])
    from collections import Counter

    print(Counter(p.kind for p in paras))
    print("glossary", len(r["glossary"]))
    for w in r["warnings"]:
        print("WARN", w)
