#!/usr/bin/env python3
"""Build the AI-navigable rules tree and machine indexes from the PDFs in sources/.

    python3 scripts/build.py            # regenerate everything

Generated (do not hand-edit): comprehensive-rules/, tournament-rules/,
infraction-procedure-guide/, judging-regular-rel/, index/.
Hand/agent-curated inputs (merged in, never overwritten): curated/*.json.
"""
from __future__ import annotations

import json
import re
import shutil
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import parse_cr  # noqa: E402
import parse_policy  # noqa: E402
from extract import hyphen_fixes, pdftotext, repair_hyphens  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources"
CUR = ROOT / "curated"
OUT_DIRS = ["comprehensive-rules", "tournament-rules", "infraction-procedure-guide", "judging-regular-rel", "index"]

SPLIT_TOKENS = 3000   # rules bigger than this become a folder of chunks
CHUNK_TOKENS = 2000   # target max per chunk
PER_ENTRY_RULES = {"701", "702"}  # one file per keyword action / ability

DOCS = {
    "CR": {"name": "Comprehensive Rules", "dir": "comprehensive-rules", "rel": None},
    "MTR": {"name": "Magic: The Gathering Tournament Rules", "dir": "tournament-rules", "rel": ["regular", "competitive", "professional"]},
    "IPG": {"name": "Magic Infraction Procedure Guide", "dir": "infraction-procedure-guide", "rel": ["competitive", "professional"]},
    "JAR": {"name": "Judging at Regular REL", "dir": "judging-regular-rel", "rel": ["regular"]},
}


def tok(s: str) -> int:
    return max(1, len(s) // 4)


def ktok(n: int) -> str:
    return f"{n/1000:.1f}k" if n >= 1000 else str(n)


def slug(s: str, maxlen: int = 48) -> str:
    s = s.lower().replace("’", "").replace("'", "")
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:maxlen].rstrip("-")


def load_curated(name: str, default):
    p = CUR / name
    if p.exists():
        return json.loads(p.read_text())
    return default


def find_source(prefix: str) -> Path:
    c = sorted(SRC.glob(f"{prefix}_*.pdf"))
    if not c:
        raise SystemExit(f"missing sources/{prefix}_*.pdf")
    return c[-1]


def yaml_front(d: dict) -> str:
    lines = ["---"]
    for k, v in d.items():
        if v is None or v == [] or v == "":
            continue
        if isinstance(v, list):
            lines.append(f"{k}: [{', '.join(json.dumps(x, ensure_ascii=False) for x in v)}]")
        else:
            lines.append(f"{k}: {json.dumps(v, ensure_ascii=False)}")
    lines.append("---")
    return "\n".join(lines) + "\n"


def rel(from_file: Path, to: Path) -> str:
    import os
    return os.path.relpath(to, from_file.parent).replace(os.sep, "/")


# --------------------------------------------------------------------------- CR refs
DOTTED = re.compile(r"(?<![\d.])(\d{3}\.\d+[a-z]?)(?![\d])")
RULE_LIST = re.compile(r"\brules?\s+((?:\d{3}(?:\.\d+[a-z]?)?(?:\s*,\s*(?:and\s+|or\s+)?|\s+(?:and|or|through)\s+)?)+)")
SECTION_REF = re.compile(r"\bsection (\d)\b")


def cr_refs(text: str) -> list[str]:
    ids: list[str] = []
    for m in DOTTED.finditer(text):
        ids.append(m.group(1))
    for m in RULE_LIST.finditer(text):
        ids.extend(re.findall(r"\d{3}(?:\.\d+[a-z]?)?", m.group(1)))
    for m in SECTION_REF.finditer(text):
        ids.append(f"section {m.group(1)}")
    out, seen = [], set()
    for i in ids:
        if i not in seen:
            seen.add(i)
            out.append(i)
    return out


# --------------------------------------------------------------------------- CR build
def build_cr(records: list, files: list, summaries: dict, tags: dict) -> dict:
    pdf = find_source("CR")
    r = parse_cr.parse(pdf)
    version = r["effective"]
    base = ROOT / "comprehensive-rules"
    src_note = f"{pdf.name} (effective {version})"

    # group paragraphs: section -> rule -> paras
    sections: list[dict] = []
    for p in r["paras"]:
        if p.kind == "section":
            sections.append({"id": p.id, "title": p.title, "rules": []})
        elif p.kind == "rule":
            sections[-1]["rules"].append({"id": p.id, "title": p.title, "paras": []})
        else:
            sections[-1]["rules"][-1]["paras"].append(p)

    id_to_path: dict[str, Path] = {}   # "702.19c" / "702" / "section 7" -> file
    plan: list[dict] = []               # files to write

    for sec in sections:
        sdir = base / f"{sec['id']}-{slug(sec['title'])}"
        id_to_path[f"section {sec['id']}"] = sdir / "README.md"
        sec["dir"] = sdir
        for rule in sec["rules"]:
            rtok = sum(tok(p.text) for p in rule["paras"])
            rule["tokens"] = rtok
            name = f"{rule['id']}-{slug(rule['title'])}"
            # group paragraphs by numbered subrule
            groups: list[list] = []
            for p in rule["paras"]:
                if p.kind == "numbered" or not groups:
                    groups.append([p])
                else:
                    groups[-1].append(p)
            if rule["id"] in PER_ENTRY_RULES:
                rdir = sdir / name
                rule["file"] = rdir / "README.md"
                rule["children"] = []
                for g in groups:
                    head = g[0]
                    title = head.text if len(head.text) < 45 and not head.text.endswith(".") else "General"
                    f = rdir / f"{head.id}-{slug(title)}.md"
                    rule["children"].append({"id": head.id, "title": title, "file": f, "paras": g})
                    plan.append({"file": f, "rule": rule, "sec": sec, "paras": g, "title": title, "id": head.id, "entry": True})
            elif rtok > SPLIT_TOKENS:
                rdir = sdir / name
                rule["file"] = rdir / "README.md"
                rule["children"] = []
                chunk: list = []
                chunks: list[list] = []
                for g in groups:
                    gt = sum(tok(p.text) for p in g)
                    if chunk and sum(tok(p.text) for p in chunk) + gt > CHUNK_TOKENS:
                        chunks.append(chunk)
                        chunk = []
                    chunk.extend(g)
                if chunk:
                    chunks.append(chunk)
                for c in chunks:
                    nums = [p.id for p in c if p.kind == "numbered"]
                    a, b = nums[0], nums[-1]
                    cid = a if a == b else f"{a}-{b.split('.')[-1]}"
                    f = rdir / f"{a}-{b}.md" if a != b else rdir / f"{a}.md"
                    title = f"{rule['title']} ({a}–{b})" if a != b else f"{rule['title']} ({a})"
                    rule["children"].append({"id": cid, "title": title, "file": f, "paras": c})
                    plan.append({"file": f, "rule": rule, "sec": sec, "paras": c, "title": title, "id": cid, "entry": False})
            else:
                rule["file"] = sdir / f"{name}.md"
                plan.append({"file": rule["file"], "rule": rule, "sec": sec, "paras": rule["paras"], "title": rule["title"], "id": rule["id"], "entry": False})
            id_to_path[rule["id"]] = rule["file"]

    for item in plan:
        for p in item["paras"]:
            id_to_path[p.id] = item["file"]

    def resolve(ref: str) -> Path | None:
        if ref in id_to_path:
            return id_to_path[ref]
        # 702.19c -> 702.19 -> 702
        m = re.match(r"(\d{3})\.(\d+)", ref)
        if m:
            return id_to_path.get(f"{m.group(1)}.{m.group(2)}") or id_to_path.get(m.group(1))
        return None

    xrefs: dict[str, list[str]] = {}
    broken: list[str] = []

    # ---- leaf files
    emitted: set[str] = set()
    for item in plan:
        f: Path = item["file"]
        rule, sec = item["rule"], item["sec"]
        if f"section {sec['id']}" not in emitted:
            emitted.add(f"section {sec['id']}")
            records.append({"id": f"CR section {sec['id']}", "doc": "CR", "kind": "section", "title": sec["title"],
                            "text": f"{sec['id']}. {sec['title']}", "path": str((sec["dir"] / "README.md").relative_to(ROOT)), "refs": []})
        if rule["id"] not in emitted:
            emitted.add(rule["id"])
            records.append({"id": f"CR {rule['id']}", "doc": "CR", "kind": "rule", "rule": rule["id"], "title": rule["title"],
                            "text": f"{rule['id']}. {rule['title']}", "path": str(rule["file"].relative_to(ROOT)), "refs": []})
        body: list[str] = []
        all_refs: list[str] = []
        for p in item["paras"]:
            first, *rest = p.lines
            label = f"{p.id}." if p.kind == "numbered" else p.id
            if item["entry"] and p is item["paras"][0] and item["title"] != "General":
                body.append(f"## {p.id}. {first}")
            else:
                body.append(f"**{label}** {first}")
            for ex in rest:
                body.append(f"> {ex}")
            refs = [x for x in cr_refs(p.text) if x != p.id]
            if refs:
                xrefs[f"CR {p.id}"] = [x if x.startswith("section") else f"CR {x}" for x in refs]
            all_refs.extend(refs)
            records.append({
                "id": f"CR {p.id}", "doc": "CR", "kind": p.kind, "rule": rule["id"], "rule_title": rule["title"],
                "section": f"{sec['id']}. {sec['title']}",
                "title": item["title"] if item["entry"] else rule["title"],
                "text": p.text, "path": str(f.relative_to(ROOT)), "refs": refs,
            })
        # see-also footer
        seen, links = set(), []
        own = {p.id for p in item["paras"]}
        for ref in all_refs:
            if ref in own:
                continue
            target = resolve(ref.replace("section ", "section ")) if not ref.startswith("section") else id_to_path.get(ref)
            if target is None:
                broken.append(f"{item['id']} -> {ref}")
                continue
            if target == f or ref in seen:
                continue
            seen.add(ref)
            links.append(f"[{ref}]({rel(f, target)})")
        fid = f"CR {item['id']}"
        heading = (
            f"# CR {rule['id']}. {rule['title']} — {item['title']}" if item["entry"]
            else f"# CR {rule['id']}. {item['title']}"
        )
        fm = {
            "id": fid, "title": item["title"], "doc": "Comprehensive Rules", "source": src_note,
            "section": f"{sec['id']}. {sec['title']}",
            "parent": f"CR {rule['id']} {rule['title']}" if rule["file"] != f else None,
            "summary": summaries.get(fid), "tags": tags.get(fid, []),
        }
        if not body:
            body = ["*(This rule has a heading only; the source document contains no subrules for it.)*"]
        content = yaml_front(fm) + heading + "\n\n" + "\n\n".join(body) + "\n"
        if links:
            content += "\n---\nSee also: " + ", ".join(links) + "\n"
        write(f, content)
        files.append({"id": fid, "doc": "CR", "title": item["title"], "path": str(f.relative_to(ROOT)),
                      "tokens": tok(content), "summary": summaries.get(fid), "tags": tags.get(fid, [])})

    # ---- folder READMEs for split rules
    for sec in sections:
        for rule in sec["rules"]:
            if "children" not in rule:
                continue
            f = rule["file"]
            rows = []
            for ch in rule["children"]:
                cid = f"CR {ch['id']}"
                t = tok("\n".join(p.text for p in ch["paras"]))
                rows.append(f"| [{ch['id']}]({rel(f, ch['file'])}) | {ch['title']} | {summaries.get(cid) or ''} | {ktok(t)} |")
            kind = "keyword" if rule["id"] in PER_ENTRY_RULES else "part"
            intro = (
                f"One file per {('keyword action' if rule['id']=='701' else 'keyword ability')}. "
                f"Find a keyword fast: `index/keywords.json`, or grep this folder for `## 702.NN. Name`.\n\n"
                if kind == "keyword" else
                f"This rule is long (~{ktok(rule['tokens'])} tokens), so it is split by numbered subrule. Read only the part you need.\n\n"
            )
            content = (
                yaml_front({"id": f"CR {rule['id']}", "title": rule["title"], "doc": "Comprehensive Rules", "source": src_note,
                            "section": f"{sec['id']}. {sec['title']}", "summary": summaries.get(f"CR {rule['id']}")})
                + f"# CR {rule['id']}. {rule['title']}\n\n" + intro
                + f"[↑ Section {sec['id']}](../README.md)\n\n"
                + ("| Rule | Keyword | Summary | Tokens |\n|---|---|---|---|\n" if kind == "keyword" else "| Rules | Part | Summary | Tokens |\n|---|---|---|---|\n")
                + "\n".join(rows) + "\n"
            )
            write(f, content)

    # ---- section READMEs
    for sec in sections:
        f = sec["dir"] / "README.md"
        rows = []
        for rule in sec["rules"]:
            rid = f"CR {rule['id']}"
            target = rule["file"]
            note = " (folder)" if "children" in rule else ""
            rows.append(f"| [{rule['id']}]({rel(f, target)}){note} | {rule['title']} | {summaries.get(rid) or ''} | {ktok(rule['tokens'])} |")
        content = (
            yaml_front({"id": f"CR section {sec['id']}", "title": sec["title"], "doc": "Comprehensive Rules", "source": src_note,
                        "summary": summaries.get(f"CR section {sec['id']}")})
            + f"# CR Section {sec['id']}: {sec['title']}\n\n[↑ Comprehensive Rules](../README.md)\n\n"
            + "| Rule | Title | Summary | Tokens |\n|---|---|---|---|\n" + "\n".join(rows) + "\n"
        )
        write(f, content)

    # ---- glossary
    gdir = base / "glossary"
    by_letter: dict[str, list] = defaultdict(list)
    for e in r["glossary"]:
        L = e["term"][0].upper()
        by_letter[L if L.isalpha() else "#"].append(e)
    glossary_index = {}
    chunks_out: list[tuple[str, Path, list]] = []
    for L, entries in sorted(by_letter.items()):
        groups: list[list] = [[]]
        for e in entries:
            if groups[-1] and sum(tok(x["text"]) + 10 for x in groups[-1]) > 2500:
                groups.append([])
            groups[-1].append(e)
        for gi, grp in enumerate(groups):
            chunks_out.append((L, gdir / (f"{L}.md" if gi == 0 else f"{L}-{gi + 1}.md"), grp))
    for L, f, entries in chunks_out:
        parts = []
        for e in entries:
            refs = cr_refs(e["text"])
            links = []
            for ref in refs:
                t = id_to_path.get(ref) if ref.startswith("section") else resolve(ref)
                if t:
                    links.append(f"[{ref}]({rel(f, t)})")
                else:
                    broken.append(f"glossary {e['term']} -> {ref}")
            block = f"### {e['term']}\n{e['text']}"
            if links:
                block += f"\n→ {', '.join(dict.fromkeys(links))}"
            parts.append(block)
            glossary_index[e["term"]] = {"text": e["text"], "refs": [x if x.startswith("section") else f"CR {x}" for x in refs], "path": str(f.relative_to(ROOT))}
        rng = f"{entries[0]['term']} – {entries[-1]['term']}"
        content = (yaml_front({"id": f"CR Glossary {f.stem}", "title": f"Glossary {rng}", "doc": "Comprehensive Rules", "source": src_note})
                   + f"# CR Glossary — {rng}\n\n[↑ Glossary index](README.md)\n\n" + "\n\n".join(parts) + "\n")
        write(f, content)
        files.append({"id": f"CR Glossary {f.stem}", "doc": "CR", "title": f"Glossary {rng}", "path": str(f.relative_to(ROOT)), "tokens": tok(content)})
    for e in r["glossary"]:  # records in source order
        g = glossary_index[e["term"]]
        records.append({"id": f"CR Glossary: {e['term']}", "doc": "CR-Glossary", "kind": "glossary", "title": e["term"],
                        "text": e["text"], "path": g["path"], "refs": [x.removeprefix("CR ") for x in g["refs"]]})
    gl = gdir / "README.md"
    letters = "\n".join(f"- [{f.stem}]({f.name}): {e[0]['term']} – {e[-1]['term']} ({len(e)} terms)" for L, f, e in chunks_out)
    write(gl, f"# CR Glossary\n\n[↑ Comprehensive Rules](../README.md)\n\n{len(r['glossary'])} terms, one file per first letter (large letters split in two). "
              f"Each term ends with links to its rules.\nMachine lookup: `index/glossary.json` (term → text, refs, path).\n\n{letters}\n")

    # ---- CR root README
    f = base / "README.md"
    rows = [f"| [{s['id']}. {s['title']}]({rel(f, s['dir'] / 'README.md')}) | "
            f"{s['rules'][0]['id']}–{s['rules'][-1]['id']} | {len(s['rules'])} | {ktok(sum(x['tokens'] for x in s['rules']))} |"
            for s in sections]
    write(f, f"""# Comprehensive Rules

Source: `sources/{pdf.name}`, **effective {version}**. Rule text is copied verbatim from that document.

**How to look something up**
- You know the rule number (e.g. `702.19c`): grep for `\\*\\*702.19c\\*\\*` (or `## 702.19.` for keyword headings) under this folder, or look up the path in `index/rules.jsonl`.
- You know a term: [glossary/](glossary/README.md) or `index/glossary.json`.
- You know a keyword (Trample, Ward, Scry…): `index/keywords.json`, or open [702 Keyword Abilities](7-additional-rules/702-keyword-abilities/README.md) / [701 Keyword Actions](7-additional-rules/701-keyword-actions/README.md).
- You know a topic: open the section README below and scan its summary table.

Numbering: section (`7`) → rule (`702`) → numbered subrule (`702.19`) → lettered subrule (`702.19c`). Lettered subrules skip `l` and `o`.
Each file ends with **See also** links to every rule it cites.

| Section | Rules | Count | Tokens |
|---|---|---|---|
""" + "\n".join(rows) + f"\n\nPlus the [Glossary](glossary/README.md) ({len(r['glossary'])} terms, ~{ktok(sum(tok(e['text']) for e in r['glossary']))} tokens).\n")

    # keyword index
    keywords = {}
    for sec in sections:
        for rule in sec["rules"]:
            if rule["id"] in PER_ENTRY_RULES:
                for ch in rule["children"]:
                    if ch["title"] == "General":
                        continue
                    keywords[ch["title"]] = {"id": f"CR {ch['id']}", "type": "keyword action" if rule["id"] == "701" else "keyword ability",
                                             "path": str(ch["file"].relative_to(ROOT))}
    return {"version": version, "source": pdf.name, "xrefs": xrefs, "glossary": glossary_index,
            "keywords": keywords, "broken": broken, "warnings": r["warnings"], "hyphen_repairs": r["hyphen_repairs"],
            "rule_count": sum(len(s["rules"]) for s in sections), "para_count": sum(1 for p in r["paras"] if p.kind in ("numbered", "lettered"))}


# --------------------------------------------------------------------------- MTR / IPG
def build_policy(code: str, records: list, files: list, summaries: dict, tags: dict) -> dict:
    meta = DOCS[code]
    pdf = find_source(code)
    r = parse_policy.parse(pdf)
    version = r["effective"]
    base = ROOT / meta["dir"]
    src_note = f"{pdf.name} (effective {version})"
    secs = r["sections"]
    top = {s.id: s for s in secs if "." not in s.id and s.id[0].isdigit()}
    tree: list[dict] = []   # top-level groups
    for s in secs:
        if s.id == "intro":
            tree.append({"sec": s, "children": [], "dir": base, "file": base / "introduction.md"})
        elif s.id[0].isalpha():
            d = base / "appendices"
            tree.append({"sec": s, "children": [], "dir": d, "file": d / f"{s.id}-{slug(s.title)}.md", "appendix": True})
        elif "." not in s.id:
            d = base / f"{s.id}-{slug(s.title)}"
            tree.append({"sec": s, "children": [], "dir": d, "file": d / "README.md", "top": True})
        else:
            parent = next(t for t in reversed(tree) if t.get("top") and t["sec"].id == s.id.split(".")[0])
            short = s.title.split(" — ", 1)[-1]
            parent["children"].append({"sec": s, "file": parent["dir"] / f"{s.id}-{slug(short)}.md"})

    def leaf(f: Path, s, parent_title: str | None, up: Path):
        sid = f"{code} {s.id}" if s.id != "intro" else f"{code} Introduction"
        fm = {"id": sid, "title": s.title, "doc": meta["name"], "source": src_note, "rel": meta["rel"],
              "penalty": s.extra or None, "parent": parent_title, "summary": summaries.get(sid), "tags": tags.get(sid, [])}
        num = f"{s.id} " if s.id != "intro" else ""
        if s.id[0].isalpha() and s.id != "intro":
            num = f"Appendix {s.id} — "
        head = f"# {code} {num}{s.title}" + (f"\n\n**Penalty:** {s.extra}" if s.extra else "")
        content = yaml_front(fm) + head + f"\n\n[↑ {up.parent.name if up.name == 'README.md' else 'index'}]({rel(f, up)})\n\n" + s.markdown
        write(f, content)
        files.append({"id": sid, "doc": code, "title": s.title, "path": str(f.relative_to(ROOT)), "tokens": tok(content),
                      "summary": summaries.get(sid), "tags": tags.get(sid, []), "rel": meta["rel"], "penalty": s.extra or None})
        records.append({"id": sid, "doc": code, "kind": "section", "title": s.title, "text": s.markdown,
                        "path": str(f.relative_to(ROOT)), "rel": meta["rel"], "penalty": s.extra or None,
                        "refs": cr_refs(s.markdown)})

    root_readme = base / "README.md"
    for t in tree:
        s = t["sec"]
        if t.get("top"):
            f = t["file"]
            has_pen = any(c["sec"].extra for c in t["children"])
            rows = []
            for c in t["children"]:
                cs = c["sec"]
                cells = [f"[{cs.id}]({rel(f, c['file'])})", cs.title]
                if has_pen:
                    cells.append(cs.extra)
                cells += [summaries.get(f"{code} {cs.id}") or "", ktok(tok(cs.markdown))]
                rows.append("| " + " | ".join(cells) + " |")
            hdr = ["§", "Title"] + (["Penalty"] if has_pen else []) + ["Summary", "Tokens"]
            intro = s.markdown.strip()
            sid = f"{code} {s.id}"
            content = (yaml_front({"id": sid, "title": s.title, "doc": meta["name"], "source": src_note, "rel": meta["rel"],
                                   "summary": summaries.get(sid)})
                       + f"# {code} {s.id}. {s.title}\n\n[↑ {meta['name']}](../README.md)\n\n"
                       + (intro + "\n\n" if intro else "")
                       + "| " + " | ".join(hdr) + " |\n|" + "---|" * len(hdr) + "\n" + "\n".join(rows) + "\n")
            write(f, content)
            records.append({"id": sid, "doc": code, "kind": "section", "title": s.title, "text": intro,
                            "path": str(f.relative_to(ROOT)), "rel": meta["rel"], "refs": cr_refs(intro)})
            for c in t["children"]:
                leaf(c["file"], c["sec"], f"{code} {s.id} {s.title}", f)
        else:
            up = root_readme if not t.get("appendix") else t["dir"] / "README.md"
            leaf(t["file"], s, None, up)

    appx = [t for t in tree if t.get("appendix")]
    if appx:
        f = base / "appendices" / "README.md"
        write(f, f"# {code} Appendices\n\n[↑ {meta['name']}](../README.md)\n\n| Appendix | Title | Tokens |\n|---|---|---|\n"
              + "\n".join(f"| [{t['sec'].id}]({rel(f, t['file'])}) | {t['sec'].title} | {ktok(tok(t['sec'].markdown))} |" for t in appx) + "\n")

    rows = []
    for t in tree:
        s = t["sec"]
        if t.get("top"):
            rows.append(f"| [{s.id}. {s.title}]({rel(root_readme, t['file'])}) | {', '.join(c['sec'].id for c in t['children'])} |")
        elif s.id == "intro":
            rows.append(f"| [Introduction]({rel(root_readme, t['file'])}) | |")
    if appx:
        rows.append(f"| [Appendices](appendices/README.md) | {', '.join(t['sec'].id + ' ' + t['sec'].title for t in appx)} |")
    rel_note = {
        "MTR": "Applies at **all** Rules Enforcement Levels (Regular, Competitive, Professional). Takes precedence over the Comprehensive Rules where they conflict.",
        "IPG": "Applies **only at Competitive and Professional REL**. At Regular REL (casual events, FNM, prereleases) use [Judging at Regular REL](../judging-regular-rel/README.md) instead; IPG penalties do not apply there.",
    }[code]
    write(root_readme, f"# {meta['name']}\n\nSource: `sources/{pdf.name}`, **effective {version}**. Text is verbatim; line wraps joined, bullets and tables preserved.\n\n"
          f"{rel_note}\n\nCite as `{code} <number>` (e.g. `{code} {secs[2].id}`). Every file has `rel:` front-matter; IPG files also have `penalty:`.\n\n"
          "| Section | Subsections |\n|---|---|\n" + "\n".join(rows) + "\n")
    return {"version": version, "source": pdf.name, "sections": len(secs)}


# --------------------------------------------------------------------------- JAR
JAR_ISSUE_IDS = [
    ("forgets a triggered ability", "missed-trigger"),
    ("sees a card in a library", "looking-at-library"),
    ("draws more cards", "drawing-extra-cards"),
    ("in-game error not mentioned", "other-game-errors"),
    ("illegal, insufficient, or another player", "deck-problems"),
]


def build_jar(records: list, files: list, summaries: dict, tags: dict) -> dict:
    pdf = find_source("JAR")
    text = pdftotext(pdf, layout=True)
    text, _ = repair_hyphens(text, hyphen_fixes(pdf))
    m = re.search(r"Updated (\w+ \d{1,2}, \d{4})", text)
    version = m.group(1) if m else "unknown"
    lines = [l.rstrip() for l in text.replace("\f", "\n").split("\n")
             if "All trademarks are property" not in l and not re.fullmatch(r"\s*\d{1,3}\s*", l)]
    # dedent
    ind = min(len(l) - len(l.lstrip()) for l in lines if l.strip() and not l.strip().startswith("•") and len(l.strip()) > 60)
    lines = [l[min(ind, len(l) - len(l.lstrip())):] for l in lines]
    heads = ["Common Issues", "General Unwanted Behaviors", "Serious Problems", "Resources"]
    parts: dict[str, list[str]] = {"Overview": []}
    cur = "Overview"
    for l in lines[1:]:
        s = l.strip()
        if s.startswith("Updated "):
            continue
        if s in heads:
            cur = s
            parts[cur] = []
            continue
        parts[cur].append(l)
    for h in heads:
        if h not in parts:
            raise SystemExit(f"JAR heading not found: {h}")
    # split common issues: each issue title starts with "A player" at col 0 after a blank/heading
    issues: list[dict] = []
    for l in parts["Common Issues"]:
        s = l.strip()
        if s.startswith("A player ") and (not issues or not issues[-1]["body"] or issues[-1]["body"][-1].strip() == ""):
            issues.append({"title": s, "body": [], "title_open": not s.endswith(")") and len(s) > 100})
            continue
        if issues and issues[-1]["title_open"]:
            issues[-1]["title"] += " " + s
            issues[-1]["title_open"] = False
            continue
        if issues:
            issues[-1]["body"].append(l)
    if len(issues) != len(JAR_ISSUE_IDS):
        raise SystemExit(f"JAR: expected {len(JAR_ISSUE_IDS)} common issues, found {len(issues)}")
    base = ROOT / "judging-regular-rel"
    src_note = f"{pdf.name} (effective {version})"
    rel_ = DOCS["JAR"]["rel"]
    out = []

    def emit(fname: str, sid: str, title: str, md: str, head: str):
        f = base / fname
        fm = {"id": sid, "title": title, "doc": DOCS["JAR"]["name"], "source": src_note, "rel": rel_,
              "summary": summaries.get(sid), "tags": tags.get(sid, [])}
        content = yaml_front(fm) + f"# {head}\n\n[↑ Judging at Regular REL](README.md)\n\n" + md
        write(f, content)
        files.append({"id": sid, "doc": "JAR", "title": title, "path": str(f.relative_to(ROOT)), "tokens": tok(content),
                      "summary": summaries.get(sid), "tags": tags.get(sid, []), "rel": rel_})
        records.append({"id": sid, "doc": "JAR", "kind": "section", "title": title, "text": md, "path": str(f.relative_to(ROOT)),
                        "rel": rel_, "refs": []})
        out.append((sid, title, f))

    emit("overview.md", "JAR Overview", "Overview and philosophy", parse_policy.to_markdown(parts["Overview"]), "JAR — Overview and philosophy")
    for iss, (needle, key) in zip(issues, JAR_ISSUE_IDS):
        if needle not in iss["title"]:
            raise SystemExit(f"JAR issue order changed: {iss['title']!r}")
        emit(f"common-issues/{key}.md", f"JAR Common Issues: {key}", iss["title"],
             parse_policy.to_markdown(iss["body"]), f"JAR — Common Issues: {iss['title']}")
    emit("general-unwanted-behaviors.md", "JAR General Unwanted Behaviors", "General Unwanted Behaviors",
         parse_policy.to_markdown(parts["General Unwanted Behaviors"]), "JAR — General Unwanted Behaviors")
    emit("serious-problems.md", "JAR Serious Problems", "Serious Problems",
         parse_policy.to_markdown(parts["Serious Problems"]), "JAR — Serious Problems")
    emit("resources.md", "JAR Resources", "Resources", parse_policy.to_markdown(parts["Resources"]), "JAR — Resources")
    # fix up common-issues relative link
    for sid, title, f in out:
        if f.parent.name == "common-issues":
            f.write_text(f.read_text().replace("](README.md)", "](../README.md)", 1))
    f = base / "README.md"
    rows = "\n".join(f"| [{sid}]({rel(f, p)}) | {t} | {summaries.get(sid) or ''} |" for sid, t, p in out)
    write(f, f"""# Judging at Regular REL (JAR)

Source: `sources/{pdf.name}`, **updated {version}**. Text is verbatim.

**This is the governing document for casual events** (Regular Rules Enforcement Level: FNM, prereleases, store events, most casual play).
At Regular REL the Infraction Procedure Guide's penalties and fixes do **not** apply; use these remedies plus common sense, prioritising education.
The [Magic Tournament Rules](../tournament-rules/README.md) still apply at every REL. For game-rule questions use the [Comprehensive Rules](../comprehensive-rules/README.md).
The whole document is ~{ktok(sum(tok(x['text']) for x in records if x['doc']=='JAR'))} tokens; reading all of it is fine.

| Citation | Situation | Summary |
|---|---|---|
{rows}
""")
    return {"version": version, "source": pdf.name, "sections": len(out)}


# --------------------------------------------------------------------------- helpers
WRITTEN: list[Path] = []


def write(f: Path, content: str):
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(content)
    WRITTEN.append(f)


def main():
    for d in OUT_DIRS:
        shutil.rmtree(ROOT / d, ignore_errors=True)
    summaries = load_curated("summaries.json", {})
    tags = load_curated("tags.json", {})
    records: list[dict] = []
    files: list[dict] = []
    cr = build_cr(records, files, summaries, tags)
    mtr = build_policy("MTR", records, files, summaries, tags)
    ipg = build_policy("IPG", records, files, summaries, tags)
    jar = build_jar(records, files, summaries, tags)

    idx = ROOT / "index"
    idx.mkdir(exist_ok=True)
    with open(idx / "rules.jsonl", "w") as fh:
        for r in records:
            fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    (idx / "files.json").write_text(json.dumps(files, ensure_ascii=False, indent=1))
    (idx / "glossary.json").write_text(json.dumps(cr["glossary"], ensure_ascii=False, indent=1))
    (idx / "keywords.json").write_text(json.dumps(dict(sorted(cr["keywords"].items())), ensure_ascii=False, indent=1))
    cited_by: dict[str, list[str]] = defaultdict(list)
    for src, dsts in cr["xrefs"].items():
        for d in dsts:
            cited_by[d].append(src)
    (idx / "xrefs.json").write_text(json.dumps({"cites": cr["xrefs"], "cited_by": cited_by}, ensure_ascii=False))
    for name in ("aliases.json", "infractions.json", "bridges.json", "id_moves.json", "ipg_adjustments.json"):
        data = load_curated(name, None)
        if data is not None:
            (idx / name).write_text(json.dumps(data, ensure_ascii=False, indent=1))
    versions = {
        "CR": {"name": DOCS["CR"]["name"], "effective": cr["version"], "source": cr["source"]},
        "MTR": {"name": DOCS["MTR"]["name"], "effective": mtr["version"], "source": mtr["source"]},
        "IPG": {"name": DOCS["IPG"]["name"], "effective": ipg["version"], "source": ipg["source"]},
        "JAR": {"name": DOCS["JAR"]["name"], "effective": jar["version"], "source": jar["source"]},
    }
    import subprocess, pypdf
    pv = subprocess.run(["pdftotext", "-v"], capture_output=True, text=True)
    versions["_build_tools"] = {"pdftotext": (pv.stderr or pv.stdout).splitlines()[0].strip(), "pypdf": pypdf.__version__}
    (idx / "versions.json").write_text(json.dumps(versions, indent=1))
    (idx / "README.md").write_text(INDEX_README)
    stats = {
        "cr_rules": cr["rule_count"], "cr_subrules": cr["para_count"], "glossary_terms": len(cr["glossary"]),
        "keywords": len(cr["keywords"]), "records": len(records), "files_written": len(WRITTEN),
        "broken_refs": cr["broken"], "parse_warnings": cr["warnings"], "hyphen_repairs": cr["hyphen_repairs"],
        "mtr_sections": mtr["sections"], "ipg_sections": ipg["sections"], "jar_sections": jar["sections"],
    }
    print(json.dumps(stats, indent=1))


INDEX_README = """# index/ — machine-readable lookups (generated by scripts/build.py)

| File | Shape | Use |
|---|---|---|
| `rules.jsonl` | one JSON object per line: `id`, `doc`, `kind`, `title`, `text`, `path`, `refs`, (`rel`, `penalty`) | Exact text of any CR subrule (`"CR 702.19c"`), MTR/IPG section (`"IPG 2.1"`), JAR section, or glossary term. `grep '"id": "CR 702.19c"' index/rules.jsonl` |
| `files.json` | list of `{id, doc, title, path, tokens, summary, tags}` | Every content file with its size; pick files to read |
| `glossary.json` | `term → {text, refs, path}` | CR glossary definitions |
| `keywords.json` | `Keyword → {id, type, path}` | Keyword abilities (702) and keyword actions (701) |
| `xrefs.json` | `{cites: {id: [ids]}, cited_by: {id: [ids]}}` | Follow "See rule …" references both ways |
| `aliases.json` | `phrase → [ids]` | Player-language phrases mapped to rules (curated) |
| `infractions.json` | list of situations → JAR remedy / IPG infraction / CR rules | Judge rulings by REL (curated) |
| `bridges.json` | CR concept ↔ tournament policy links | (curated) |
| `versions.json` | doc → effective date and source file | Put in every citation |
| `ipg_adjustments.json` | IPG penalty upgrades/downgrades with their conditions (quoted by sentence start) | Check a non-base penalty at Competitive/Professional REL |
| `id_moves.json` | renumbering history: per update, old id → new id | Translate a citation from an older rules version (`get_rule(id, as_of)` in the MCP server) |

Citation ids: `CR 702.19c`, `CR Glossary: Trample`, `MTR 3.4`, `IPG 2.1`, `JAR Common Issues: missed-trigger`.
"""

if __name__ == "__main__":
    main()
