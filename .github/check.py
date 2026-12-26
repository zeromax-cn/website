"""Check static pages using Cloudflare's extensionless HTML routes."""
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

import html5lib

origin = "https://zeromax.cn"
pages = {
    path: html5lib.parse(path.read_bytes(), namespaceHTMLElements=False)
    for path in Path(".").rglob("*.html")
    if not any(part.startswith(".") or part == "node_modules" for part in path.parts)
}
errors = []
external = set()

for path, page in pages.items():
    metas = page.findall("./head/meta[@name='viewport']")
    content = metas[0].get("content", "") if len(metas) == 1 else ""
    fields = re.sub(r"\s+", "", content.lower()).split(",")
    if "width=device-width" not in fields or not any(
        re.fullmatch(r"initial-scale=1(?:\.0+)?", field) for field in fields
    ):
        errors.append(f"{path}: expected width=device-width, initial-scale=1")

    for node in page.iter():
        link = node.get("href", node.get("src"))
        if link is None:
            continue
        url = urlsplit(urljoin(f"{origin}/{path}", link))
        if url.scheme in ("mailto", "tel", "data"):
            continue
        if url.netloc != "zeromax.cn":
            external.add(url.geturl())
            continue
        target = Path(unquote(url.path).lstrip("/"))
        if target.is_dir():
            target /= "index.html"
        elif not target.suffix:
            target = target.with_suffix(".html")
        if not link or not target.is_file():
            errors.append(f"{path}: broken link {link!r}")
        elif url.fragment and target in pages and not any(
            element.get("id") == unquote(url.fragment) for element in pages[target].iter()
        ):
            errors.append(f"{path}: missing anchor {link}")

for link in sorted(external):
    result = subprocess.run([
        "curl", "--proto", "=https,http", "--fail", "--silent", "--show-error",
        "--location", "--retry", "2", "--max-time", "15", "--output", "/dev/null", "--", link
    ])
    if result.returncode:
        errors.append(f"Unreachable: {link}")

products = json.loads(Path("products.json").read_text())
for product in products:
    if not product["name"] or not product["description"] or product["status"] not in ("内测中", "即将发布"):
        errors.append(f"Invalid product: {product}")

if errors:
    raise SystemExit("\n".join(errors))
print(f"Checked {len(pages)} pages, {len(external)} external links and {len(products)} products.")
