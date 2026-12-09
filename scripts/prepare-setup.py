"""Prepare the validated archive for NSIS and enumerate only package-owned files."""
from pathlib import Path
from zipfile import ZipFile
import sys

root = Path(__file__).resolve().parents[1] / "distribution"
payload = root / "payload"
with ZipFile(sys.argv[1]) as archive:
    archive.extractall(payload)
files = [p for p in payload.rglob("*") if p.is_file()]
dirs = sorted((p for p in payload.rglob("*") if p.is_dir()), key=lambda p: len(p.parts), reverse=True)
def instruction(action, path):
    relative = str(path.relative_to(payload)).replace("/", "\\")
    return f'{action} "$INSTDIR\\{relative}"'
lines = [instruction("Delete", p) for p in files + [payload / "Offtrack.exe"]]
lines.extend(instruction("RMDir", p) for p in dirs)
(root / "remove-files.nsh").write_text("\n".join(lines) + "\n")
