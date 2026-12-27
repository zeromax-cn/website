"""Rebuild sitemap.xml from published HTML routes."""
import json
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
    paths = routes()
    for route in paths:
        ET.SubElement(ET.SubElement(root, "url"), "loc").text = ORIGIN + route
    ET.indent(root)
    xml = ET.tostring(root, encoding="unicode", xml_declaration=True)
    (ROOT / "sitemap.xml").write_text(xml + "\n", encoding="utf-8")

    # Keep the curated descriptions and section order in llms.txt.
    guide = ROOT / "llms.txt"
    text = guide.read_text(encoding="utf-8")
    entries = [("/downloads/", "桌面软件下载中心", "查看平台版本、SHA256 校验及安装放行指南。")]
    for product in json.loads((ROOT / "products.json").read_text(encoding="utf-8")):
        entries.append((product["url"], product["name"], product["description"]))
    missing = [
        f"- [{name}]({ORIGIN}{route})：{description}"
        for route, name, description in entries
        if route in paths and f"]({ORIGIN}{route})" not in text
    ]
    if missing:
        anchor = "## 核心产品"
        section = anchor + "\n\n" + "\n".join(missing)
        guide.write_text(text.replace(anchor, section, 1), encoding="utf-8")


if __name__ == "__main__":
    main()
