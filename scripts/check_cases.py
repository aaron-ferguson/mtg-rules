#!/usr/bin/env python3
"""Check validation cases (validation/cases.jsonl) against the source policy and write validation/REVIEW.md.

A case is a rules question taken from an allowed source, restated in our own words, with the
source's ruling and citations next to ours. This script never decides who is right. It:
  - rejects cases from blocked or unlisted sources (validation/sources.json) and malformed cases;
  - translates the source's citations to current rule numbers (curated/id_moves.json, as of the
    publish date) and rejects citations that resolve to nothing;
  - marks cases whose cited rules changed after the source was published (audit/changes/), or that
    predate the change history we track, so an outdated ruling can't pass as a conflict or an agreement;
  - lists every conflict, partial agreement and outdated-risk case in validation/REVIEW.md for the owner.

    python3 scripts/check_cases.py          # exit 1 on policy violations; conflicts are reported, not failures
"""
from __future__ import annotations

import datetime as dt
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
VAL = ROOT / "validation"
REQUIRED = ("id", "source_url", "source_published", "question", "source_ruling", "source_cites", "verdict")
VERDICTS = {"pending", "agree", "partial", "conflict"}


def load_index() -> dict[str, dict]:
    return {r["id"]: r for r in (json.loads(l) for l in (ROOT / "index" / "rules.jsonl").read_text().splitlines() if l)}


def parse_date(s: str) -> dt.date:
    for fmt in ("%Y-%m-%d", "%B %d, %Y"):
        try:
            return dt.datetime.strptime(s.strip(), fmt).date()
        except ValueError:
            pass
    raise ValueError(f"unrecognized date {s!r}")


def resolve(rid: str, published: dt.date, history: list[dict]) -> tuple[str, list[str]]:
    """Old citation -> current id, following every renumbering after the publish date."""
    cur, steps = rid, []
    for h in history:
        to = h["moves"].get(cur)
        if to and published < parse_date(h["to_versions"].get(cur.split(" ")[0], "1900-01-01")):
            steps.append(f"{cur} → {to}")
            cur = to
    return cur, steps


def change_log() -> tuple[dict[str, dt.date], list[tuple[dt.date, str, set[str]]]]:
    """Per doc: the earliest version whose changes we track; and each update's changed ids."""
    baseline: dict[str, dt.date] = {}
    updates = []
    for f in sorted((ROOT / "audit" / "changes").glob("*.md")):
        m = re.match(r"(\d{4}-\d{2}-\d{2})-(\w+)\.md$", f.name)
        if not m:
            continue
        text = f.read_text()
        frm = re.search(r"update: (\d{4}-\d{2}-\d{2}) →", text)
        doc = m.group(2)
        if frm:
            baseline[doc] = min(baseline.get(doc, dt.date.max), dt.date.fromisoformat(frm.group(1)))
        # added / removed / changed entries; a pure renumbering (same text) is not a change
        ids, renumbered = set(), set()
        for sec in re.split(r"^## ", text, flags=re.M)[1:]:
            if sec.startswith("Renumbered"):
                for a, b in re.findall(r"^- `([^`]+)` → `([^`]+)`", sec, re.M):
                    renumbered |= {a, b}
            else:
                ids |= set(re.findall(r"^(?:- |### )`([^`]+)`", sec, re.M))
        ids -= renumbered  # reports list a renumbered id as removed + added too
        updates.append((dt.date.fromisoformat(m.group(1)), doc, ids))
    return baseline, updates


def touches(cited: str, changed: set[str]) -> list[str]:
    """Changed ids at or under a cited id (CR 603 covers 603.7g)."""
    return sorted(c for c in changed if c == cited or c.startswith(cited + ".") or
                  (re.match(r"^CR \d{3}\.\d+$", cited) and re.fullmatch(re.escape(cited) + r"[a-z]", c)))


def main() -> int:
    policy = json.loads((VAL / "sources.json").read_text())["domains"]
    history = json.loads((ROOT / "curated" / "id_moves.json").read_text()) if (ROOT / "curated" / "id_moves.json").exists() else []
    versions = {k: v for k, v in json.loads((ROOT / "index" / "versions.json").read_text()).items() if not k.startswith("_")}
    index = load_index()
    baseline, updates = change_log()
    for doc, v in versions.items():
        baseline.setdefault(doc, parse_date(v["effective"]))

    errors, rows, seen = [], [], set()
    lines = [l for l in (VAL / "cases.jsonl").read_text().splitlines() if l.strip()]
    for n, line in enumerate(lines, 1):
        try:
            c = json.loads(line)
        except json.JSONDecodeError as e:
            errors.append(f"line {n}: invalid JSON ({e})")
            continue
        cid = c.get("id", f"line {n}")
        missing = [k for k in REQUIRED if not c.get(k) and c.get(k) != []]
        if missing:
            errors.append(f"{cid}: missing {missing}")
            continue
        if cid in seen:
            errors.append(f"{cid}: duplicate id")
        seen.add(cid)
        host = (urlparse(c["source_url"]).hostname or "").lower()
        tier = policy.get(host)
        if tier is None:
            errors.append(f"{cid}: source {host!r} is not in validation/sources.json (unlisted sources are not allowed)")
            continue
        if tier == "blocked":
            errors.append(f"{cid}: source {host!r} is blocked by policy")
            continue
        if c["verdict"] not in VERDICTS:
            errors.append(f"{cid}: verdict must be one of {sorted(VERDICTS)}")
        try:
            published = dt.date.fromisoformat(c["source_published"])
        except ValueError:
            errors.append(f"{cid}: source_published must be YYYY-MM-DD")
            continue

        current, flags, info = [], [], []
        cited = [(rid, True) for rid in c["source_cites"]] + [(rid, False) for rid in c.get("our_cites", [])]
        if published < min(baseline.values()):
            # we can't see rule changes before our first tracked version; matters most when the rulings differ
            (flags if c["verdict"] in ("conflict", "partial") else info).append(
                f"published before the rule changes we track (from {min(baseline.values())}): changes before then are not checked")
        for rid, from_source in cited:
            if not from_source:
                # our citations are current ids; a change to them after publication can make the source's ruling outdated
                if rid not in index:
                    errors.append(f"{cid}: our_cites {rid} is not a current rule id")
                    continue
                doc = rid.split(" ")[0]
                for date, udoc, changed in updates:
                    if udoc == doc and date > published and touches(rid, changed):
                        hit = touches(rid, changed)
                        flags.append(f"{doc} {date} changed {', '.join(hit[:5])} (cited in our ruling)")
                continue
            now, steps = resolve(rid, published, history)
            if now not in index:
                errors.append(f"{cid}: cited {rid} does not resolve to a current rule")
                continue
            current.append(now)
            if steps:
                info.append(f"renumbered since publication: {', '.join(steps)}")
            doc = now.split(" ")[0]
            for date, udoc, changed in updates:
                if udoc == doc and date > published:
                    hit = touches(now, changed) or touches(rid, changed)
                    if hit:
                        flags.append(f"{doc} {date} changed {', '.join(hit[:5])}{'…' if len(hit) > 5 else ''}")
        rows.append({"case": c, "tier": tier, "current": current, "flags": sorted(set(flags)), "info": sorted(set(info))})

    write_review(rows, errors)
    counts = {v: sum(1 for r in rows if r["case"]["verdict"] == v) for v in sorted(VERDICTS)}
    risky = sum(1 for r in rows if r["flags"])
    print(f"[cases] {len(rows)} valid, {len(errors)} rejected · verdicts {counts} · outdated-risk {risky}")
    for e in errors:
        print(f"  REJECTED {e}")
    print("  -> validation/REVIEW.md")
    return 1 if errors else 0


def write_review(rows: list[dict], errors: list[str]):
    needs = [r for r in rows if r["case"]["verdict"] in ("conflict", "partial") and not r["case"].get("resolution")]
    risky = [r for r in rows if r["flags"] and r not in needs]
    resolved = [r for r in rows if r["case"].get("resolution")]
    out = ["# Validation review", "",
           "Generated by `scripts/check_cases.py` from `validation/cases.jsonl`. Policy: `validation/README.md`.", "",
           f"{len(rows)} cases · {sum(r['case']['verdict'] == 'agree' for r in rows)} agree · "
           f"{len(needs)} need review · {len(risky)} outdated-risk · {len(resolved)} resolved · {len(errors)} rejected", ""]

    def block(r):
        c = r["case"]
        s = [f"### {c['id']} · {c['verdict']} · {r['tier']} · published {c['source_published']}",
             f"Source: <{c['source_url']}>", "", f"**Question:** {c['question']}",
             f"**Source ruling:** {c['source_ruling']}" + (f" ({', '.join(c['source_cites'])})" if c["source_cites"] else " _(no rules cited)_")]
        if r["current"] != c["source_cites"]:
            s.append(f"_Current numbering: {', '.join(r['current'])}_")
        if c.get("our_ruling"):
            s.append(f"**Our ruling:** {c['our_ruling']} ({', '.join(c.get('our_cites', []))})")
        for f in r["flags"]:
            s.append(f"- ⚠ {f}")
        for f in r["info"]:
            s.append(f"- ℹ {f}")
        if c.get("notes"):
            s.append(f"- Notes: {c['notes']}")
        if c.get("resolution"):
            res = c["resolution"]
            s.append(f"- Resolution ({res.get('date', '?')}): {res.get('decision')}")
        return "\n".join(s) + "\n"

    out += ["## Needs your review (conflicts and partial agreement)", ""] + ([block(r) for r in needs] or ["None.", ""])
    out += ["## Cited rules changed since the source was published",
            "", "The rulings still agree under the current rules unless listed above. Re-check if the source is reused.", ""] + ([block(r) for r in risky] or ["None.", ""])
    out += ["## Resolved", ""] + ([block(r) for r in resolved] or ["None.", ""])
    if errors:
        out += ["## Rejected", ""] + [f"- {e}" for e in errors] + [""]
    (VAL / "REVIEW.md").write_text("\n".join(out))


if __name__ == "__main__":
    sys.exit(main())
