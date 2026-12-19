"""Build a standalone HTML file and a source archive using the checked-in assets."""

from html import escape
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / "Beretta-92GTS.html"
ARCHIVE = ROOT.parent / "Beretta-92GTS-source.zip"


def inline_script(match):
    source = (ROOT / match[1]).read_text(encoding="utf-8")
    # Protect inline JavaScript strings that contain the HTML end tag.
    source = re.sub(r"</script", lambda m: "<\\/" + m[0][2:], source, flags=re.I)
    return "<script>\n" + source + "\n</script>"


def build():
    page = (ROOT / "index.html").read_text(encoding="utf-8")
    page = re.sub(r'<script src="\./([^"]+)"></script>', inline_script, page)
    css = (ROOT / "viewer.css").read_text(encoding="utf-8")
    page = page.replace('<link rel="stylesheet" href="./viewer.css">', f"<style>{css}</style>")
    notices = "\n".join(
        f"{path.stem}\n{path.read_text(encoding='utf-8')}" for path in sorted(ROOT.glob("vendor/*.LICENSE"))
    )
    page = page.replace("</body>", f"<template id=\"licenses\">{escape(notices)}</template></body>")
    OUTPUT.write_text(page, encoding="utf-8")
    with ZipFile(ARCHIVE, "w", ZIP_DEFLATED) as archive:
        for pattern in ("index.html", "README.md", "*.js", "viewer.css", "locales/*.js",
                        "model/*.py", "model/*.js", "model/*.c", "vendor/*.js",
                        "vendor/*.LICENSE", "tests/*.mjs"):
            for path in sorted(ROOT.glob(pattern)):
                archive.write(path, ROOT.name / path.relative_to(ROOT))
    print(OUTPUT, ARCHIVE, sep="\n")


if __name__ == "__main__":
    build()
