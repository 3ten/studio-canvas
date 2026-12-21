"""Create a source ZIP from an explicit list of distribution files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from install import FILES

root = Path(__file__).resolve().parent
name = "Studio-Canvas-" + (root / "VERSION").read_text().strip()
dest = root.parent / "releases" / (name + ".zip")
dest.parent.mkdir(exist_ok=True)
with ZipFile(dest, "w", compression=ZIP_DEFLATED) as archive:
    archive.write(root / "INSTALL.md", name + "/INSTALL.md")
    archive.write(root.parent / "LICENSE", name + "/LICENSE")
    archive.write(root.parent / "LICENSE", name + "/studio/LICENSE")
    for item in (*FILES, "install.py"):
        archive.write(root / item, name + "/studio/" + item)
print(dest)
