"""Package the built app, a verified Windows Node binary, and the Edge launcher."""
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
NODE_SHA256 = "86fc4785327db5f5c7558dc6156c543b433c313e813a222e088086222ab4afa6"
DEPENDENCIES = ("sirv", "@polka/url", "mrmime", "totalist")


def package(runtime: Path, license_file: Path, output: Path) -> None:
    with runtime.open("rb") as executable:
        if hashlib.file_digest(executable, "sha256").hexdigest() != NODE_SHA256:
            raise ValueError("Expected the official Node.js 24.22.3 Windows x64 binary")

    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        for directory in ("dist", "server", *("node_modules/" + name for name in DEPENDENCIES)):
            for file in (ROOT / directory).rglob("*"):
                if file.is_file():
                    archive.write(file, file.relative_to(ROOT))
        for file in (ROOT / "desktop/windows").iterdir():
            archive.write(file, file.name)
        archive.write(ROOT / "public/_headers", "public/_headers")
        archive.write(runtime, "node.exe")
        archive.write(license_file, "NODE-LICENSE.txt")
        allowed = ("SUPABASE_URL=", "SUPABASE_PUBLISHABLE_KEY=")
        env_file = ROOT / ".env"
        if env_file.exists():
            # Package only public client configuration. Keep provider credentials server-side.
            environment = [line for line in env_file.read_text().splitlines() if line.startswith(allowed)]
            archive.writestr(".env", "\n".join(environment) + "\n")
        with TemporaryDirectory() as tmp:
            icon = Path(tmp) / "app.ico"
            Image.open(ROOT / "public/icon-512.png").save(icon, sizes=[(16,16),(32,32),(48,48),(256,256)])
            archive.write(icon, "public/offtrack.ico")


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("node_executable", type=Path)
    parser.add_argument("node_license", type=Path)
    parser.add_argument("output_zip", type=Path)
    arguments = parser.parse_args()
    package(arguments.node_executable, arguments.node_license, arguments.output_zip)
