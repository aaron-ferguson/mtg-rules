#!/usr/bin/env python3
"""Check Wizards of the Coast for new versions of the CR, MTR, IPG and JAR; download
and apply them; record everything in audit/.

    python3 scripts/update_rules.py --dry-run     # discover only, change nothing
    python3 scripts/update_rules.py               # discover, download, rebuild, validate, test, audit
    python3 scripts/update_rules.py --doc MTR     # limit to one document

Exit codes: 0 = finished (see result.status), 2 = discovery failed for a document.
Writes a machine-readable result to --result (default: audit/last_run.json) for CI to act on.
Git commits/pushes/PRs are done by the caller (.github/workflows/update-rules.yml), not here.

Statuses:
  no_change       nothing newer found
  updated         new documents applied; validation and tests passed
  needs_review    new documents applied but validation or tests failed (changes left in place)
  build_failed    parser could not handle a new document (sources reverted, download kept in .cache/)
  discovery_failed  a source page could not be read or no document link was found
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources"
AUDIT = ROOT / "audit"
CACHE = ROOT / ".cache" / "downloads"
UA = "Mozilla/5.0 (compatible; mtg-rules-updater/1.0; +https://github.com/aaron-ferguson/mtg-rules)"

MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}

# Where each document is announced. Pages are scanned for links matching `pattern`.
SOURCES = {
    "CR": {
        "pages": ["https://magic.wizards.com/en/rules"],
        "pattern": r"https?://media\.wizards\.com/[^\"'<>\s]*?MagicCompRules(?: |%20)?(\d{8})\.pdf",
    },
    "MTR": {
        "pages": ["https://wpn.wizards.com/en/rules-documents"],
        "pattern": r"https?://media\.wizards\.com/[^\"'<>]*?MTG_MTR_([0-9A-Za-z_ %]+?)_EN\.pdf",
    },
    "IPG": {
        "pages": ["https://wpn.wizards.com/en/rules-documents"],
        "pattern": r"https?://media\.wizards\.com/[^\"'<>]*?MTG_IPG_([0-9A-Za-z_ %]+?)_EN\.pdf",
    },
    "JAR": {
        # Not currently linked from a Wizards page; the judges' blog link can lag behind.
        "pages": ["https://wpn.wizards.com/en/rules-documents", "https://blogs.magicjudges.org/rules/jar/"],
        "pattern": r"https?://media\.wizards\.com/[^\"'<>]*?MTG_JAR_([0-9A-Za-z_ %]+?)_EN\.pdf",
        "probe": "https://media.wizards.com/ContentResources/WPN/MTG_JAR_{stamp}_EN.pdf",
    },
}


# --------------------------------------------------------------------------- helpers
def now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def http_get(url: str, timeout: int = 60) -> bytes:
    req = urllib.request.Request(url.replace(" ", "%20"), headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def http_exists(url: str) -> bool:
    req = urllib.request.Request(url.replace(" ", "%20"), headers={"User-Agent": UA}, method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200 and "pdf" in (r.headers.get("Content-Type") or "pdf")
    except Exception:
        return False


def parse_stamp(stamp: str) -> dt.date | None:
    """'20261106', '2026_Feb27', '2025_Apr 21', '2024Sep23', '2024Aug2' -> date."""
    s = stamp.replace("%20", " ")
    if re.fullmatch(r"\d{8}", s):
        return dt.date(int(s[:4]), int(s[4:6]), int(s[6:]))
    m = re.fullmatch(r"(\d{4})[_ ]?([A-Za-z]{3})[A-Za-z]*[_ ]?(\d{1,2})", s)
    if m and m.group(2).lower() in MONTHS:
        return dt.date(int(m.group(1)), MONTHS[m.group(2).lower()], int(m.group(3)))
    return None


def current_versions() -> dict[str, tuple[dt.date, Path]]:
    out = {}
    for doc in SOURCES:
        files = sorted(SRC.glob(f"{doc}_*.pdf"))
        if files:
            out[doc] = (dt.date.fromisoformat(files[-1].stem.split("_", 1)[1]), files[-1])
    return out


def run(cmd: list[str], cwd: Path = ROOT, timeout: int = 900) -> tuple[int, str]:
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout + p.stderr)


# --------------------------------------------------------------------------- discovery
def discover(docs: list[str], current: dict) -> tuple[dict, list[str]]:
    found: dict[str, dict] = {}
    problems: list[str] = []
    page_cache: dict[str, str] = {}
    for doc in docs:
        cfg = SOURCES[doc]
        cands: list[tuple[dt.date, str]] = []
        for page in cfg["pages"]:
            try:
                if page not in page_cache:
                    page_cache[page] = http_get(page).decode("utf-8", "replace").replace("\\u002F", "/").replace("\\/", "/")
                html = page_cache[page]
            except Exception as e:  # network or HTTP error
                problems.append(f"{doc}: could not read {page}: {e}")
                continue
            for m in re.finditer(cfg["pattern"], html):
                d = parse_stamp(m.group(1))
                if d:
                    cands.append((d, m.group(0)))
        found[doc] = {"candidates": sorted({c[1]: c for c in cands}.values(), reverse=True)}
    # JAR: probe likely filenames near any other document's release date
    if "JAR" in docs:
        dates = {c[0] for d in found.values() for c in d["candidates"]} | {v[0] for k, v in current.items() if k != "JAR"}
        tried = 0
        for base in sorted(dates, reverse=True)[:6]:
            for delta in range(-7, 8):
                day = base + dt.timedelta(days=delta)
                if "JAR" in current and day <= current["JAR"][0]:
                    continue
                for stamp in (f"{day.year}{day:%b}{day.day}", f"{day.year}_{day:%b}{day.day}", f"{day.year}_{day:%b} {day.day}"):
                    tried += 1
                    url = SOURCES["JAR"]["probe"].format(stamp=stamp)
                    if http_exists(url):
                        found["JAR"]["candidates"].insert(0, (day, url))
        found["JAR"]["probed"] = tried
        found["JAR"]["candidates"].sort(reverse=True)
    for doc in docs:
        c = found[doc]["candidates"]
        if not c:
            if doc == "JAR":
                found[doc]["warning"] = "JAR is not linked from any known page; probing found nothing newer. Check manually if the IPG/MTR changed."
            else:
                problems.append(f"{doc}: no document link found on {SOURCES[doc]['pages']} (page layout may have changed)")
            continue
        found[doc]["latest_date"], found[doc]["latest_url"] = c[0][0], c[0][1]
    return found, problems


# --------------------------------------------------------------------------- rule diff
def load_index(path: Path) -> dict[str, dict]:
    if not path.exists():
        return {}
    return {r["id"]: r for r in (json.loads(l) for l in path.read_text().splitlines())}


def diff_index(old: dict, new: dict, docs: list[str]) -> dict:
    def doc_of(r):
        return "CR" if r["doc"] in ("CR", "CR-Glossary") else r["doc"]

    out = {}
    for doc in docs:
        o = {k: v for k, v in old.items() if doc_of(v) == doc}
        n = {k: v for k, v in new.items() if doc_of(v) == doc}
        added = sorted(set(n) - set(o))
        removed = sorted(set(o) - set(n))
        changed = sorted(k for k in set(o) & set(n) if o[k]["text"] != n[k]["text"] or o[k]["title"] != n[k]["title"])
        # renumbered: identical text moved to a new id (e.g. 506.7a -> 506.8a)
        by_text_new = {}
        for k in added + changed:
            by_text_new.setdefault(n[k]["text"], k)
        renumbered = []
        for k in removed + changed:
            t = o[k]["text"]
            if len(t) > 40 and t in by_text_new and by_text_new[t] != k:
                renumbered.append([k, by_text_new[t]])
        out[doc] = {"added": added, "removed": removed, "changed": changed, "renumbered": renumbered}
    return out


def _content(index: dict, rid: str) -> str | None:
    """Text behind an id, including children for CR rules/numbered subrules; heading numbers excluded."""
    r = index.get(rid)
    if r is None:
        return None
    if r["doc"] == "CR" and r["kind"] in ("rule", "numbered"):
        num = rid[3:]
        kids = [x for x in index.values() if x["doc"] == "CR" and x["kind"] in ("numbered", "lettered")
                and (x.get("rule") == num if r["kind"] == "rule" else re.fullmatch(re.escape(num) + r"[a-z]?", x["id"][3:]))]
        return "\n".join(x["text"] for x in kids) or r["title"]
    return r["title"] + "\n" + r["text"]


def curated_references_to(old: dict, new: dict, moves: dict[str, str]) -> list[dict]:
    """After ids are migrated: ruling-critical curated data whose cited text changed or disappeared."""
    inverse = {v: k for k, v in moves.items()}
    # renumbered cross-references inside rule text ("see rule 733" -> "734") are not substantive
    num_moves = {k[3:]: v[3:] for k, v in moves.items() if k.startswith("CR ") and v.startswith("CR ")}
    num_pat = re.compile(r"(?<![\d.])(" + "|".join(re.escape(k) for k in sorted(num_moves, key=len, reverse=True)) + r")(?![\d]|\.\d)") if num_moves else None

    def renumber(text: str | None) -> str | None:
        return num_pat.sub(lambda m: num_moves[m.group(1)], text) if (text and num_pat) else text

    hits = []
    for rel in ("curated/infractions.json", "curated/bridges.json", "tests/scenarios.json"):
        ids = set(re.findall(r'"((?:CR|MTR|IPG|JAR) [^"]+)"', (ROOT / rel).read_text()))
        for rid in sorted(ids):
            if rid not in new and not rid.startswith("CR Glossary"):
                hits.append({"file": rel, "id": rid, "reason": "id no longer exists"})
                continue
            before = renumber(_content(old, inverse.get(rid, rid)))
            after = _content(new, rid)
            if before is None:
                continue  # newly referenced id
            if before != after:
                moved = f" (was {inverse[rid]})" if rid in inverse else ""
                hits.append({"file": rel, "id": rid, "reason": f"cited text changed{moved}"})
    return hits


def change_report(doc: str, d: dict, old: dict, new: dict, meta: dict) -> str:
    import difflib

    lines = [f"# {doc} update: {meta['old_version']} → {meta['new_version']}", "",
             f"- Source: {meta['url']}", f"- SHA-256: `{meta['sha256']}`", f"- Applied: {meta['applied_at']}", "",
             f"**{len(d['added'])} added, {len(d['removed'])} removed, {len(d['changed'])} changed, {len(d['renumbered'])} renumbered** "
             "(rules/sections/glossary entries; a renumbered entry also counts as added/removed or changed)", ""]
    if d["renumbered"]:
        lines.append("## Renumbered (same text, new id)")
        lines += [f"- `{a}` → `{b}`" for a, b in d["renumbered"]]
        lines.append("")
    for label, key in (("Added", "added"), ("Removed", "removed")):
        if d[key]:
            lines.append(f"## {label}")
            src = new if key == "added" else old
            lines += [f"- `{i}` {src[i]['title']}: {src[i]['text'][:160].replace(chr(10), ' ')}" for i in d[key]]
            lines.append("")
    if d["changed"]:
        lines.append("## Changed")
        for i in d["changed"]:
            a, b = old[i]["text"].split(". "), new[i]["text"].split(". ")
            diff = [l for l in difflib.unified_diff(a, b, lineterm="", n=0) if not l.startswith(("---", "+++", "@@"))]
            lines.append(f"### `{i}` {new[i]['title']}")
            lines.append("```diff")
            lines += [l[:400] for l in diff[:20]]
            lines.append("```")
    return "\n".join(lines) + "\n"


# --------------------------------------------------------------------------- apply
def effective_date_from_pdf(pdf: Path) -> dt.date | None:
    code, text = run(["pdftotext", "-l", "3", str(pdf), "-"])
    m = re.search(r"(?:effective as of|Effective|Updated)\s+(\w+)\s+(\d{1,2}),\s+(\d{4})", text)
    if not m or m.group(1)[:3].lower() not in MONTHS:
        return None
    return dt.date(int(m.group(3)), MONTHS[m.group(1)[:3].lower()], int(m.group(2)))


def update_readme_dates(versions: dict[str, str]):
    p = ROOT / "README.md"
    s = p.read_text()
    folder = {"CR": "comprehensive-rules", "MTR": "tournament-rules", "JAR": "judging-regular-rel", "IPG": "infraction-procedure-guide"}
    for doc, date in versions.items():
        s = re.sub(rf"(\]\({folder[doc]}/README\.md\) \| )\d{{4}}-\d{{2}}-\d{{2}}", rf"\g<1>{date}", s)
    p.write_text(s)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="discover only; download and change nothing")
    ap.add_argument("--doc", action="append", choices=list(SOURCES), help="limit to these documents")
    ap.add_argument("--trigger", default=os.environ.get("UPDATE_TRIGGER", "manual"), help="recorded in the audit log")
    ap.add_argument("--skip-tests", action="store_true", help="skip the MCP test suite")
    ap.add_argument("--result", default=str(AUDIT / "last_run.json"))
    args = ap.parse_args()
    docs = args.doc or list(SOURCES)

    started = now()
    current = current_versions()
    found, problems = discover(docs, current)
    result: dict = {"run_at": started, "trigger": args.trigger, "dry_run": args.dry_run, "documents": {}, "problems": problems, "warnings": []}
    updates = []
    for doc in docs:
        cur = current.get(doc)
        f = found[doc]
        entry = {"current": cur[0].isoformat() if cur else None}
        if f.get("warning"):
            result["warnings"].append(f["warning"])
        if "latest_date" in f:
            entry.update({"latest": f["latest_date"].isoformat(), "url": f["latest_url"]})
            if not cur or f["latest_date"] > cur[0]:
                entry["action"] = "update"
                updates.append(doc)
            else:
                entry["action"] = "none"
        else:
            entry["action"] = "unknown"
        result["documents"][doc] = entry

    print(f"[discover] {json.dumps(result['documents'], indent=1)}")
    for p in problems:
        print("[problem]", p)
    for w in result["warnings"]:
        print("[warning]", w)

    if problems and not updates:
        result["status"] = "discovery_failed"
    elif not updates:
        result["status"] = "no_change"
    elif args.dry_run:
        result["status"] = "updates_available"
    else:
        result.update(apply_updates(updates, result, current, args))
        if problems and result["status"] == "updated":
            result["status"] = "needs_review"
    result["finished_at"] = now()
    if not args.dry_run:
        write_audit(result)
    Path(args.result).parent.mkdir(parents=True, exist_ok=True)
    Path(args.result).write_text(json.dumps(result, indent=1, default=str))
    print(f"[result] status={result['status']}")
    sys.exit(2 if result["status"] == "discovery_failed" else 0)


def apply_updates(updates: list[str], result: dict, current: dict, args) -> dict:
    CACHE.mkdir(parents=True, exist_ok=True)
    old_index = load_index(ROOT / "index" / "rules.jsonl")
    applied: dict[str, dict] = {}
    moved: list[tuple[Path | None, Path]] = []   # (old file removed, new file added) for rollback
    for doc in updates:
        info = result["documents"][doc]
        data = http_get(info["url"], timeout=180)
        if not data.startswith(b"%PDF") or len(data) < 20_000:
            result["problems"].append(f"{doc}: download from {info['url']} is not a PDF ({len(data)} bytes)")
            continue
        sha = hashlib.sha256(data).hexdigest()
        tmp = CACHE / f"{doc}_{info['latest']}.pdf"
        tmp.write_bytes(data)
        eff = effective_date_from_pdf(tmp)
        date = eff or dt.date.fromisoformat(info["latest"])
        if eff and eff.isoformat() != info["latest"]:
            result["warnings"].append(f"{doc}: filename date {info['latest']} but document says effective {eff}; using {eff}")
        if doc in current and date <= current[doc][0]:
            result["warnings"].append(f"{doc}: downloaded file is effective {date}, not newer than current {current[doc][0]}; skipped")
            continue
        dest = SRC / f"{doc}_{date.isoformat()}.pdf"
        old = current.get(doc, (None, None))[1]
        shutil.copy(tmp, dest)
        if old and old.exists():
            shutil.copy(old, CACHE / f"previous_{old.name}")
            old.unlink()
        moved.append((old, dest))
        applied[doc] = {"old_version": current[doc][0].isoformat() if doc in current else None, "new_version": date.isoformat(),
                        "url": info["url"], "sha256": sha, "bytes": len(data), "applied_at": now()}
        print(f"[download] {doc} {date} {len(data)} bytes sha256={sha[:12]}")
    if not applied:
        return {"status": "no_change" if not result["problems"] else "discovery_failed", "applied": {}}

    code, out = run([sys.executable, "scripts/build.py"])
    if code != 0:
        # roll back sources so the repo stays consistent; keep downloads in .cache for debugging
        for old, new in moved:
            new.unlink(missing_ok=True)
            if old is not None:
                shutil.copy(CACHE / f"previous_{old.name}", old)
        run([sys.executable, "scripts/build.py"])
        tail = "\n".join(out.strip().splitlines()[-25:])
        print("[build] FAILED\n" + tail)
        return {"status": "build_failed", "applied": applied, "build_log_tail": tail}
    stats = json.loads(out[out.index("{"):]) if "{" in out else {}

    new_index = load_index(ROOT / "index" / "rules.jsonl")
    diffs = diff_index(old_index, new_index, list(applied))
    changes_dir = AUDIT / "changes"
    changes_dir.mkdir(parents=True, exist_ok=True)
    for doc, meta in applied.items():
        meta["diff_counts"] = {k: len(v) for k, v in diffs[doc].items()}
        report = changes_dir / f"{meta['new_version']}-{doc}.md"
        report.write_text(change_report(doc, diffs[doc], old_index, new_index, meta))
        meta["report"] = str(report.relative_to(ROOT))
    update_readme_dates({d: m["new_version"] for d, m in applied.items()})
    # carry curated references across renumbering (identical text, new id), then rebuild
    sys.path.insert(0, str(ROOT / "scripts"))
    import migrate_ids
    move_report: dict = {}
    moves = migrate_ids.build_map(old_index, new_index, move_report)
    referenced = migrate_ids.referenced_ids()  # before rewriting: ids as curated data knew them
    moves.update(migrate_ids.chunk_map(referenced, new_index,
                                       json.loads((ROOT / "index" / "files.json").read_text())))
    moved_counts = migrate_ids.apply_map(moves)
    if moves:
        hist = ROOT / "curated" / "id_moves.json"
        data = json.loads(hist.read_text()) if hist.exists() else []
        versions = json.loads((ROOT / "index" / "versions.json").read_text())
        data.append({"to_versions": {k: v["effective"] for k, v in versions.items() if not k.startswith("_")},
                     "moves": moves, "fuzzy": move_report["fuzzy"]})
        hist.write_text(json.dumps(data, indent=1))
        run([sys.executable, "scripts/build.py"])
        print(f"[migrate] {len(moves)} id moves applied to curated data: {moved_counts}")
    review_refs = curated_references_to(old_index, new_index, moves)
    # near-miss renumberings: not migrated automatically; a human picks the right target
    for a in move_report["ambiguous"]:
        if a["old"] in referenced:
            review_refs.append({"file": "curated/*", "id": a["old"],
                                "reason": f"possibly renumbered to {a['candidate']} (similarity {a['similarity']}); not migrated"})
    for r in review_refs:
        print(f"[review] {r['file']} cites {r['id']}: {r['reason']}")

    vcode, vout = run([sys.executable, "scripts/validate.py"])
    validation = {"passed": vcode == 0, "summary": [l for l in vout.splitlines() if l.startswith(("[", "RESULT", "FAIL"))]}
    stale = [l.split("needs enrichment:")[1].strip() for l in vout.splitlines() if "needs enrichment:" in l]
    m = re.search(r"\[enrichment\].*missing (\d+), stale (\d+)", vout)
    enrichment = {"missing": int(m.group(1)) if m else None, "stale": int(m.group(2)) if m else None, "examples": stale}

    tests = {"skipped": True}
    if not args.skip_tests and shutil.which("npm"):
        tcode, tout = run(["bash", "-c", "cd mcp && (npm ci --silent || npm install --silent) && npm test"], timeout=900)
        rate = re.search(r"scenario hit rate: ([^\n]+)", tout)
        tests = {"skipped": False, "passed": tcode == 0, "scenario_hit_rate": rate.group(1) if rate else None,
                 "tail": "\n".join(tout.strip().splitlines()[-12:]) if tcode else ""}
    ok = validation["passed"] and (tests.get("skipped") or tests.get("passed")) and not review_refs
    return {"status": "updated" if ok else "needs_review", "applied": applied, "review_refs": review_refs,
            "id_moves": {"count": len(moves), "rewritten": moved_counts, "fuzzy": len(move_report["fuzzy"]),
                         "ambiguous": move_report["ambiguous"]}, "build": {k: stats.get(k) for k in ("cr_rules", "cr_subrules", "records", "broken_refs")},
            "validation": validation, "enrichment": enrichment, "tests": tests}


def write_audit(result: dict):
    AUDIT.mkdir(exist_ok=True)
    with open(AUDIT / "updates.jsonl", "a") as fh:
        fh.write(json.dumps(result, default=str) + "\n")
    lines = [f"## {result['run_at']} · {result['status']} · trigger: {result['trigger']}", ""]
    for doc, e in result["documents"].items():
        lines.append(f"- **{doc}**: current {e.get('current')} · latest found {e.get('latest', 'n/a')} · action {e.get('action')}")
    for doc, a in result.get("applied", {}).items():
        dc = a.get("diff_counts", {})
        rn = f", {dc['renumbered']} renumbered" if dc.get("renumbered") else ""
        lines.append(f"- Applied **{doc}** {a['old_version']} → {a['new_version']} ({dc.get('added', '?')} added, {dc.get('removed', '?')} removed, "
                     f"{dc.get('changed', '?')} changed{rn}) · [report]({Path(a['report']).relative_to('audit') if a.get('report') else ''}) · sha256 `{a['sha256'][:12]}`")
    if result.get("id_moves", {}).get("count"):
        lines.append(f"- Renumbering: {result['id_moves']['count']} ids moved; curated references rewritten {result['id_moves']['rewritten']} (history: curated/id_moves.json)")
    for r in result.get("review_refs", []):
        lines.append(f"- 🔎 Review: `{r['file']}` cites `{r['id']}` ({r['reason']})")
    if "validation" in result:
        lines.append(f"- Validation: {'pass' if result['validation']['passed'] else 'FAIL'}; enrichment missing {result['enrichment']['missing']}, stale {result['enrichment']['stale']}")
    if "tests" in result and not result["tests"].get("skipped"):
        lines.append(f"- Tests: {'pass' if result['tests']['passed'] else 'FAIL'}; scenario hit rate {result['tests'].get('scenario_hit_rate')}")
    for p in result["problems"]:
        lines.append(f"- ⚠️ Problem: {p}")
    for w in result["warnings"]:
        lines.append(f"- Note: {w}")
    if result.get("build_log_tail"):
        lines += ["", "```", result["build_log_tail"], "```"]
    log = AUDIT / "CHANGELOG.md"
    head = "# Rules update audit log\n\nNewest first. Machine-readable history: `updates.jsonl`. Per-update rule diffs: `changes/`.\n\n"
    body = log.read_text()[len(head):] if log.exists() else ""
    log.write_text(head + "\n".join(lines) + "\n\n" + body)


if __name__ == "__main__":
    main()
