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


def hyphen_fixes(pdf: Path) -> dict[str, str]:
    """Map dehyphenated tokens (as pdftotext emits them) back to their hyphenated form."""
    ref = _pypdf_text(str(pdf))
    words = set(WORD.findall(ref))
    fixes: dict[str, str] = {}
    for w in words:
        if "-" not in w:
            continue
        idxs = [i for i, c in enumerate(w) if c == "-"]
        for i in idxs:
            variant = w[:i] + w[i + 1 :]
            # Only repair when the joined form never legitimately occurs.
            if variant not in words:
                fixes[variant] = w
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
