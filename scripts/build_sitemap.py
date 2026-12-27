"""Rebuild sitemap.xml from published HTML routes."""
from pathlib import Path
from urllib.parse import quote
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://zeromax.cn"


def routes():
    paths = set()
    for entry in (ROOT / ".assetsignore").read_text().splitlines():
        if not entry.startswith("!") or not entry.endswith(".html"):
            continue
        relative = Path(entry[1:])
        page = ROOT / relative
        if page.name == "404.html":
            continue
        path = relative.parent if page.name == "index.html" else relative.with_suffix("")
        route = "/" + quote("/".join(path.parts))
        if page.name == "index.html" and path.parts:
            route += "/"
        paths.add(route)
    return sorted(paths)


def main():
    root = ET.Element("urlset", xmlns="http://www.sitemaps.org/schemas/sitemap/0.9")
    for route in routes():
        ET.SubElement(ET.SubElement(root, "url"), "loc").text = ORIGIN + route
    ET.indent(root)
    xml = ET.tostring(root, encoding="unicode", xml_declaration=True)
    (ROOT / "sitemap.xml").write_text(xml + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
