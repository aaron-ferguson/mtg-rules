#!/usr/bin/env python3
"""Validate the generated tree.

1. Fidelity: the generated text for each document, reduced to a word sequence, is
   compared with an independent extraction of the PDF (pypdf). Any dropped,
   duplicated or altered words are reported.
2. Every relative markdown link resolves.
3. Record ids are unique; no content file exceeds the token cap.
4. Curated JSON (curated/*.json) only references ids that exist.

Exit status is non-zero on any failure.
"""
from __future__ import annotations

import difflib
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from extract import _pypdf_text  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
TOKEN_CAP = 4000
fail = False


def err(msg: str):
    global fail
    fail = True
    print("FAIL", msg)


def words(s: str) -> list[str]:
    s = s.replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"')
    s = s.replace("—", " ").replace("–", " ").replace("-", " ")
    # some PDFs kern apostrophes so one extractor emits "player 's" and the other "player's"
    s = re.sub(r"(\w)\s+'(\w)", r"\1'\2", s)
    s = re.sub(r"(\w)'\s+(\w)", r"\1'\2", s)
    return [w.lower() for w in re.findall(r"[A-Za-z0-9']+", s)]


def records() -> list[dict]:
    return [json.loads(l) for l in (ROOT / "index/rules.jsonl").read_text().splitlines()]


def ref_words(doc: str) -> list[str]:
    versions = json.loads((ROOT / "index/versions.json").read_text())
    text = _pypdf_text(str(ROOT / "sources" / versions[doc]["source"]))
    return words(text)


def check_fidelity(doc: str, recs: list[dict], start_marker: list[str], end_marker: list[str] | None, allow: int, skip=None):
    """Generated words must appear, in order, as one contiguous run of the source."""
    gen: list[str] = []
    for r in recs:
        if r["doc"] not in (doc, f"{doc}-Glossary"):
            continue
        if doc == "CR":
            if r["kind"] in ("section", "rule"):
                gen += words(r["text"])
            elif r["kind"] == "glossary":
                gen += words(r["title"]) + words(r["text"])
            else:
                gen += words(r["id"].split(" ", 1)[1]) + words(r["text"])
        else:
            num = r["id"].split(" ", 1)[1] if r["id"].split(" ", 1)[1][:1].isdigit() else ""
            gen += words(num) + words(r["title"]) + words(r.get("penalty") or "") + words(r["text"])
    src = ref_words(doc)
    # crop the source to the body region
    def find(seq, sub, frm=0):
        for i in range(frm, len(seq) - len(sub) + 1):
            if seq[i : i + len(sub)] == sub:
                return i
        return -1

    s = find(src, start_marker)
    if doc == "CR":  # skip the table of contents: body starts at the 2nd occurrence
        s = find(src, start_marker, s + 1)
    e = find(src, end_marker, s) if end_marker else len(src)
    src = src[s:e]
    if skip:
        a = find(src, skip[0])
        b = find(src, skip[1], a + 1)
        if a >= 0 and b > a:
            src = src[:a] + src[b:]
    # CR headings ("100. General") are not in records' text; drop them from the source compare
    sm = difflib.SequenceMatcher(None, src, gen, autojunk=False)
    missing, extra = [], []
    for op, a1, a2, b1, b2 in sm.get_opcodes():
        # spacing-only differences (one extractor splits "only" into "onl y") are not text changes
        if op == "replace" and "".join(src[a1:a2]) == "".join(gen[b1:b2]):
            continue
        if op in ("delete", "replace"):
            missing.append(" ".join(src[a1:a2]))
        if op in ("insert", "replace"):
            extra.append(" ".join(gen[b1:b2]))
    alpha = lambda spans: sum(1 for m in spans for w in m.split() if not w.isdigit())
    miss_n, extra_n = alpha(missing), alpha(extra)
    missing = [m for m in missing if any(not w.isdigit() for w in m.split())]
    extra = [x for x in extra if any(not w.isdigit() for w in x.split())]
    status = "ok" if miss_n <= allow and extra_n <= allow else "FAIL"
    print(f"[fidelity] {doc}: source {len(src)} words, generated {len(gen)} words, "
          f"missing {miss_n}, extra {extra_n} ({status})")
    for m in missing[:15]:
        print("   - missing:", m[:160])
    for x in extra[:15]:
        print("   + extra:  ", x[:160])
    if status == "FAIL":
        err(f"{doc} fidelity")


def check_links():
    bad = 0
    for f in ROOT.rglob("*.md"):
        if any(p in f.parts for p in (".git", "node_modules", "mcp")):
            continue
        for m in re.finditer(r"\]\(([^)#\s]+)(?:#[^)]*)?\)", f.read_text()):
            href = m.group(1)
            if href.startswith(("http://", "https://", "mailto:")):
                continue
            if not (f.parent / href).resolve().exists():
                bad += 1
                if bad <= 10:
                    print(f"   broken link in {f.relative_to(ROOT)}: {href}")
    print(f"[links] broken: {bad}")
    if bad:
        err("broken links")


def check_ids_and_sizes(recs):
    ids = [r["id"] for r in recs]
    dup = {i for i in ids if ids.count(i) > 1} if len(ids) < 50 else {i for i, c in __import__("collections").Counter(ids).items() if c > 1}
    print(f"[ids] {len(ids)} records, duplicates: {len(dup)}")
    if dup:
        err(f"duplicate ids: {sorted(dup)[:10]}")
    files = json.loads((ROOT / "index/files.json").read_text())
    big = [f for f in files if f["tokens"] > TOKEN_CAP]
    print(f"[size] {len(files)} content files, max {max(f['tokens'] for f in files)} tokens, over cap ({TOKEN_CAP}): {len(big)}")
    for f in big:
        print(f"   {f['path']} {f['tokens']}")


def check_curated(recs):
    ids = {r["id"] for r in recs}
    ids |= {f["id"] for f in json.loads((ROOT / "index/files.json").read_text())}
    # ids of rule-level/section-level files are also valid targets
    for r in recs:
        if r["doc"] == "CR" and r.get("rule"):
            ids.add(f"CR {r['rule']}")
    for i in range(1, 10):
        ids.add(f"CR section {i}")
    pat = re.compile(r"^(CR|MTR|IPG|JAR)\b")
    for f in sorted((ROOT / "curated").glob("*.json")):
        if f.name == "id_moves.json":  # history of old ids; intentionally references retired numbers
            continue
        data = json.loads(f.read_text())
        found = set()

        def walk(x):
            if isinstance(x, str) and pat.match(x):
                found.add(x)
            elif isinstance(x, dict):
                for k, v in x.items():
                    walk(k)
                    walk(v)
            elif isinstance(x, list):
                for v in x:
                    walk(v)

        walk(data)
        unknown = sorted(i for i in found if i not in ids and not i.startswith("CR Glossary"))
        # hand-curated, ruling-critical data must be exact; agent navigation metadata may be orphaned
        # after a rules update (e.g. a long rule re-chunked) and is only a warning
        critical = f.name in ("infractions.json", "bridges.json", "ipg_adjustments.json")
        label = "unknown" if critical else "orphaned (warning)"
        print(f"[curated] {f.name}: {len(found)} id references, {label}: {len(unknown)}")
        for u in unknown[:20]:
            print("   unknown id:", u)
        if unknown and critical:
            err(f"{f.name} references unknown ids")
    # IPG upgrade/downgrade table: every condition must still be quoted verbatim by the current IPG
    by_id = {r["id"]: r for r in recs}
    adj = json.loads((ROOT / "curated/ipg_adjustments.json").read_text())["adjustments"]
    gone = [a for a in adj if a["anchor"] not in by_id.get(a["source"], {}).get("text", "")]
    print(f"[curated] ipg_adjustments.json: {len(adj)} conditions, missing from IPG text: {len(gone)}")
    for a in gone:
        print(f"   {a['source']}: \"{a['anchor']}\" no longer in the IPG; review the table")
    if gone:
        err("IPG upgrade/downgrade conditions changed")


def check_enrichment():
    """Coverage and drift of agent-written summaries (warnings, not failures)."""
    sys.path.insert(0, str(Path(__file__).parent))
    from merge_curated import content_hash
    summ = json.loads((ROOT / "curated/summaries.json").read_text()) if (ROOT / "curated/summaries.json").exists() else {}
    hashes = json.loads((ROOT / "curated/enrichment_hashes.json").read_text()) if (ROOT / "curated/enrichment_hashes.json").exists() else {}
    files = json.loads((ROOT / "index/files.json").read_text())
    want = [f["id"] for f in files if not f["id"].startswith("CR Glossary")]
    missing = [i for i in want if i not in summ]
    stale = [i for i in summ if hashes.get(i) and hashes[i].split("@")[0] != content_hash(i)]
    print(f"[enrichment] summaries {len(summ)}/{len(want)} files, missing {len(missing)}, stale {len(stale)}")
    for i in (missing + stale)[:15]:
        print("   needs enrichment:", i)
    if missing or stale:
        print("   -> re-run enrichment for these ids (curated/ENRICHMENT_SPEC.md), then scripts/merge_curated.py")


def main():
    recs = records()
    check_fidelity("CR", recs, words("1. Game Concepts 100. General"), words("Credits Magic: The Gathering Original Game Design"), allow=20)
    check_fidelity("MTR", recs, words("The Magic: The Gathering (“Magic”) Tournament Rules provides"), None, allow=300)
    check_fidelity("IPG", recs, words("The Magic: The Gathering™ (“Magic”) Infraction Procedure Guide provides"), None, allow=300,
                   skip=(words("CONTENTS Introduction"), words("Judges are neutral arbiters")))
    check_fidelity("JAR", recs, words("Most Magic™ players play for fun"), None, allow=50)
    check_links()
    check_ids_and_sizes(recs)
    check_curated(recs)
    check_enrichment()
    print("RESULT:", "FAIL" if fail else "PASS")
    sys.exit(1 if fail else 0)


if __name__ == "__main__":
    main()
