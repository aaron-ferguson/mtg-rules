#!/usr/bin/env python3
"""Carry curated references across a rules renumbering.

When Wizards inserts a rule, later rules shift (2026-11-06: 732 Taking Shortcuts -> 733).
Ids in curated data stay *valid* but point at different text. This script builds an
old-id -> new-id map from two index snapshots and rewrites every curated file in one
simultaneous pass, so chains like 732->733, 733->734 cannot cascade.

Mapping rules (only unambiguous moves are applied):
  - subrules/sections/glossary: identical text under a different id
  - rule headings (CR 732 "Taking Shortcuts"): identical title under a different number
  - file chunk ids (CR 107.4-16) are not mapped: they are regenerated; their enrichment goes stale

    python3 scripts/migrate_ids.py OLD_rules.jsonl [NEW_rules.jsonl] [--dry-run]
    git show HEAD:index/rules.jsonl > /tmp/old.jsonl && python3 scripts/migrate_ids.py /tmp/old.jsonl

scripts/update_rules.py runs this automatically, once per update. Each applied migration is recorded in
curated/id_moves.json and the script refuses to apply a migration to the same versions twice.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGETS = ["curated/infractions.json", "curated/bridges.json", "tests/scenarios.json",
           "curated/summaries.json", "curated/tags.json", "curated/aliases.json", "curated/enrichment_hashes.json"]


def load(path: Path) -> dict[str, dict]:
    return {r["id"]: r for r in (json.loads(l) for l in path.read_text().splitlines() if l.strip())}


def build_map(old: dict, new: dict) -> dict[str, str]:
    m: dict[str, str] = {}
    # rule headings by (doc, title)
    old_rules = {(r["doc"], r["title"]): k for k, r in old.items() if r["kind"] == "rule"}
    new_rules = {(r["doc"], r["title"]): k for k, r in new.items() if r["kind"] == "rule"}
    for key, ok in old_rules.items():
        nk = new_rules.get(key)
        if nk and nk != ok:
            m[ok] = nk
    # everything else by identical text (unique on both sides)
    def by_text(d):
        out: dict[str, list[str]] = {}
        for k, r in d.items():
            if r["kind"] != "rule" and len(r["text"]) > 40:
                out.setdefault((r["doc"], r["text"]), []).append(k)
        return out
    ot, nt = by_text(old), by_text(new)
    for key, oks in ot.items():
        nks = nt.get(key)
        if len(oks) == 1 and nks and len(nks) == 1 and nks[0] != oks[0]:
            m[oks[0]] = nks[0]
    return m


CHUNK = re.compile(r"^CR (\d{3}\.\d+)-\d+$")


def chunk_map(ids: set[str], new: dict, files: list[dict]) -> dict[str, str]:
    """Chunk file ids ("CR 712.9-20") vanish when a long rule is re-split. Map each unknown chunk id
    to the file that now holds its first subrule (e.g. "CR 712" or "CR 712.1-8")."""
    by_path = {f["path"]: f["id"] for f in files}
    known = set(new) | set(by_path.values())
    out = {}
    for i in ids:
        m = CHUNK.match(i)
        if i in known or not m:
            continue
        first = new.get(f"CR {m.group(1)}")
        if first and first["path"] in by_path:
            out[i] = by_path[first["path"]]
    return out


def referenced_ids(root: Path = ROOT) -> set[str]:
    ids: set[str] = set()
    for p in [root / f for f in TARGETS] + sorted((root / "curated" / "parts").glob("*.json")):
        if p.exists():
            ids |= set(re.findall(r'"(CR [^"]+)"', p.read_text()))
    return ids


def apply_map(m: dict[str, str], files=TARGETS, dry_run=False, root: Path = ROOT, parts=True) -> dict[str, int]:
    """Rewrite quoted ids ("CR 732") everywhere in the target JSON files, simultaneously."""
    if not m:
        return {}
    pat = re.compile(r'"(' + "|".join(re.escape(k) for k in sorted(m, key=len, reverse=True)) + r')"')
    paths = [root / f for f in files] + (sorted((root / "curated" / "parts").glob("*.json")) if parts else [])
    counts = {}
    for p in paths:
        if not p.exists():
            continue
        s = p.read_text()
        n = 0

        def sub(mm):
            nonlocal n
            n += 1
            return f'"{m[mm.group(1)]}"'

        s2 = pat.sub(sub, s)
        if n:
            counts[str(p.relative_to(root))] = n
            if not dry_run:
                json.loads(s2)  # must stay valid JSON
                p.write_text(s2)
    return counts


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry = "--dry-run" in sys.argv
    old = load(Path(args[0]))
    new = load(Path(args[1]) if len(args) > 1 else ROOT / "index" / "rules.jsonl")
    # Guard: a migration is not idempotent (re-applying 732->733 would turn the migrated 733 into 734).
    versions = json.loads((ROOT / "index" / "versions.json").read_text())
    target = {k: v["effective"] for k, v in versions.items() if not k.startswith("_")}
    hist = ROOT / "curated" / "id_moves.json"
    history = json.loads(hist.read_text()) if hist.exists() else []
    if any(all(target.get(d) == v for d, v in h["to_versions"].items()) for h in history) and "--force" not in sys.argv:
        sys.exit(f"Already migrated to {target} (curated/id_moves.json). Re-applying would shift ids twice. Use --force only if you know why.")
    m = build_map(old, new)
    files = json.loads((ROOT / "index" / "files.json").read_text())
    m.update(chunk_map(referenced_ids(), new, files))
    print(f"{len(m)} id moves")
    for k in list(m)[:15]:
        print(f"  {k} -> {m[k]}")
    counts = apply_map(m, dry_run=dry)
    print(("would rewrite" if dry else "rewrote"), json.dumps(counts, indent=1))
    (ROOT / "index").mkdir(exist_ok=True)
    if not dry:
        history.append({"to_versions": target, "moves": m})
        hist.write_text(json.dumps(history, indent=1))


if __name__ == "__main__":
    main()
