"""PDF -> clean text helpers shared by the build scripts.

pdftotext keeps line structure (needed to find rule boundaries) but silently drops
hyphens when a hyphenated compound wraps at a line end ("Free-for-All" -> "Free-forAll").
pypdf keeps those hyphens but loses paragraph structure. We use pdftotext for structure
and pypdf's vocabulary to restore the dropped hyphens.
"""
from __future__ import annotations

import logging
import re
import subprocess
from functools import lru_cache
from pathlib import Path

WORD = re.compile(r"[A-Za-z0-9’'][A-Za-z0-9’'\-]*[A-Za-z0-9]")


def pdftotext(pdf: Path, layout: bool = False) -> str:
    args = ["pdftotext", "-enc", "UTF-8"]
    if layout:
        args.append("-layout")
    out = subprocess.run(args + [str(pdf), "-"], check=True, capture_output=True)
    return out.stdout.decode("utf-8")


@lru_cache(maxsize=None)
def _pypdf_text(pdf: str) -> str:
    import pypdf

    logging.disable(logging.WARNING)
    reader = pypdf.PdfReader(pdf)
    return "\n".join(p.extract_text() or "" for p in reader.pages)


@lru_cache(maxsize=None)
def _layout_fixes(pdf: str) -> tuple[tuple[str, str], ...]:
    """pdftotext -layout keeps a hyphen at the end of a wrapped line ("two-" / "character").
    Pair each with the next line's first word; skip joins that also occur as real words."""
    text = pdftotext(Path(pdf), layout=True)
    lines = [l.strip() for l in text.replace("\f", "\n").split("\n")]
    words = set(WORD.findall(text))
    out = []
    for i, l in enumerate(lines):
        m = re.search(r"(\S*[A-Za-z])-$", l)
        if not m:
            continue
        nxt = next((x for x in lines[i + 1 : i + 4] if x), "")
        m2 = re.match(r"([A-Za-z][A-Za-z’']*)", nxt)
        if not m2:
            continue
        left = WORD.findall(m.group(1))
        if not left:
            continue
        joined = left[-1] + m2.group(1)
        if joined not in words:
            out.append((joined, left[-1] + "-" + m2.group(1)))
    return tuple(out)


def hyphen_fixes(pdf: Path) -> dict[str, str]:
    """Map dehyphenated tokens (as pdftotext emits them) back to their hyphenated form.
    Primary source: line-end hyphens in pdftotext -layout output. Fallback: pypdf vocabulary."""
    fixes = dict(_layout_fixes(str(pdf)))
    ref = _pypdf_text(str(pdf))
    words = set(WORD.findall(ref))
    for w in words:
        if "-" not in w:
            continue
        idxs = [i for i, c in enumerate(w) if c == "-"]
        for i in idxs:
            variant = w[:i] + w[i + 1 :]
            # Only repair when the joined form never legitimately occurs.
            if variant not in words:
                fixes.setdefault(variant, w)
    return fixes


def repair_hyphens(text: str, fixes: dict[str, str]) -> tuple[str, int]:
    count = 0

    def sub(m: re.Match) -> str:
        nonlocal count
        w = m.group(0)
        if w in fixes:
            count += 1
            return fixes[w]
        return w

    return WORD.sub(sub, text), count


def clean_pdf_text(pdf: Path) -> tuple[str, int]:
    raw = pdftotext(pdf)
    fixed, n = repair_hyphens(raw, hyphen_fixes(pdf))
    return fixed.replace("\f", "\n"), n
