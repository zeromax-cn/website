"""Rebuild sitemap.xml from public HTML routes and planned core pages."""
from pathlib import Path
from urllib.parse import quote
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://zeromax.cn"
PLANNED = {"/downloads", "/security"}


def routes():
    paths = set(PLANNED)
    for page in ROOT.rglob("*.html"):
        relative = page.relative_to(ROOT)
        if any(part.startswith(".") or part in {"node_modules", "test", "scripts"}
               for part in relative.parts):
            continue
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
