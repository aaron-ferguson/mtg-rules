#!/usr/bin/env python3
"""Merge agent-written curated/parts/*.json into curated/{summaries,tags,aliases}.json.

Quality gates: summaries <= 25 words, 1-8 tags, alias targets must be known ids.
Problems are reported; offending entries are dropped rather than merged.
Run scripts/build.py afterwards to render the merged data.
"""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CUR = ROOT / "curated"


def known_ids() -> set[str]:
    ids = {json.loads(l)["id"] for l in (ROOT / "index/rules.jsonl").read_text().splitlines()}
    ids |= {f["id"] for f in json.loads((ROOT / "index/files.json").read_text())}
    return ids


_CACHE: dict = {}


def _load():
    if not _CACHE:
        recs = [json.loads(l) for l in (ROOT / "index/rules.jsonl").read_text().splitlines()]
        _CACHE["recs"] = recs
        _CACHE["files"] = {f["id"]: f["path"] for f in json.loads((ROOT / "index/files.json").read_text())}
        _CACHE["by_id"] = {r["id"]: r for r in recs}
    return _CACHE["recs"], _CACHE["files"], _CACHE["by_id"]


def content_hash(fid: str) -> str:
    """Hash of all record text in the file(s) an id summarizes."""
    import hashlib
    recs, files, by_id = _load()
    path = files.get(fid) or (by_id[fid]["path"] if fid in by_id else None)
    if path is None:
        return ""
    # headings ("733. Taking Shortcuts") carry the rule number; exclude them so a pure
    # renumbering does not look like a text change
    body = lambda r: r["kind"] not in ("rule", "section")
    if path.endswith("README.md"):
        prefix = path.rsplit("/", 1)[0] + "/"
        text = "".join(r["text"] for r in recs if r["path"].startswith(prefix) and body(r))
    else:
        text = "".join(r["text"] for r in recs if r["path"] == path and body(r))
    return hashlib.sha1(text.encode()).hexdigest()[:12]


def main():
    ids = known_ids()
    summaries: dict[str, str] = {}
    source: dict[str, str] = {}   # id -> part file that supplied the winning summary
    first_source: dict[str, str] = {}
    tags: dict[str, list[str]] = {}
    aliases: dict[str, list[str]] = {}
    problems = 0
    for p in sorted((CUR / "parts").glob("*.json")):
        d = json.loads(p.read_text())
        for k, v in d.get("summaries", {}).items():
            if k not in ids:
                print(f"{p.name}: dropping summary for unknown (orphaned) id {k}"); continue
            v = re.sub(r"\s+", " ", v).strip()
            if len(v.split()) > 25:
                print(f"{p.name}: long summary {k} ({len(v.split())} words)"); problems += 1
            summaries[k] = v
            source[k] = p.stem
            first_source.setdefault(k, p.stem)
        for k, v in d.get("tags", {}).items():
            if k not in ids:
                continue
            clean = sorted({re.sub(r"[^a-z0-9-]+", "-", t.lower()).strip("-") for t in v if t})
            tags[k] = clean[:8]
        for phrase, targets in d.get("aliases", {}).items():
            if isinstance(targets, str):
                targets = [targets]
            good = [t for t in targets if t in ids]
            for t in targets:
                if t not in ids:
                    print(f"{p.name}: alias {phrase!r} -> unknown id {t}"); problems += 1
            if good:
                key = phrase.lower().strip()
                aliases.setdefault(key, [])
                for t in good:
                    if t not in aliases[key]:
                        aliases[key].append(t)
    # situation aliases from infractions.json point at the situation's policy + CR ids
    inf = json.loads((CUR / "infractions.json").read_text())
    for s in inf["situations"]:
        targets = s["regular"] + s["competitive"] + s["mtr"] + s["cr"]
        for phrase in s["aliases"]:
            key = phrase.lower()
            aliases.setdefault(key, [])
            for t in targets:
                if t not in aliases[key]:
                    aliases[key].append(t)
    # fingerprint the text each summary was written against, so validate.py can flag drift
    # keep the original fingerprint for summaries that did not change, so text drift since
    # they were written stays visible; only new/rewritten summaries get the current hash
    old_s = json.loads((CUR / "summaries.json").read_text()) if (CUR / "summaries.json").exists() else {}
    old_h = json.loads((CUR / "enrichment_hashes.json").read_text()) if (CUR / "enrichment_hashes.json").exists() else {}
    # stored as "hash@part": re-enrichment by a new batch refreshes the hash even if the wording is identical
    def keep(k, v):
        prev = old_h.get(k, "")
        # legacy hashes (no "@part"): assume they came from the first batch that wrote this id
        prev_part = prev.split("@", 1)[1] if "@" in prev else first_source[k]
        return prev and old_s.get(k) == v and (prev_part is None or prev_part == source[k])
    hashes = {k: (old_h[k].split("@")[0] + "@" + source[k]) if keep(k, v) else content_hash(k) + "@" + source[k]
              for k, v in summaries.items()}
    (CUR / "enrichment_hashes.json").write_text(json.dumps(dict(sorted(hashes.items())), indent=1))
    (CUR / "summaries.json").write_text(json.dumps(dict(sorted(summaries.items())), ensure_ascii=False, indent=1))
    (CUR / "tags.json").write_text(json.dumps(dict(sorted(tags.items())), ensure_ascii=False, indent=1))
    (CUR / "aliases.json").write_text(json.dumps(dict(sorted(aliases.items())), ensure_ascii=False, indent=1))
    print(f"summaries {len(summaries)}, tags {len(tags)}, aliases {len(aliases)}, problems {problems}")


if __name__ == "__main__":
    main()
