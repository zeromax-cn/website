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
links = []

for path, page in pages.items():
    metas = page.findall("./head/meta[@name='viewport']")
    content = metas[0].get("content", "") if len(metas) == 1 else ""
    fields = re.sub(r"\s+", "", content.lower()).split(",")
    if "width=device-width" not in fields or not any(
        re.fullmatch(r"initial-scale=1(?:\.0+)?", field) for field in fields
    ):
        errors.append(f"{path}: expected width=device-width, initial-scale=1")

    for selector in ("./head/meta[@property='og:image']", "./head/meta[@name='twitter:image']"):
        for meta in page.findall(selector):
            links.append((path, meta.get("content", "")))
    for node in page.iter():
        link = node.get("href", node.get("src"))
        if link is not None:
            links.append((path, link))

# Cloudflare publishes only the explicit exceptions in .assetsignore.
published = {Path(line[1:]) for line in Path(".assetsignore").read_text().splitlines()
             if line.startswith("!") and not line.endswith("/")}
for path in published:
    if not path.is_file():
        errors.append(f"Missing published asset: {path}")
    elif path.suffix in (".js", ".mjs", ".css"):
        for ref in re.findall(r"""(?:from\s+|fetch\(|url\()\s*["']?([^"')\s]+)""", path.read_text()):
            if ref.startswith(("/", "./", "../", "https://")):
                links.append((path, ref))
for path in pages:
    if path not in published:
        errors.append(f"Unpublished page: {path}")

products = json.loads(Path("products.json").read_text())
for product in products:
    if not all(locale.get(key) for locale in (product, product["en"]) for key in ("name", "description")) or product["status"] not in ("内测中", "即将发布", "规划中", "已上线"):
        errors.append(f"Invalid product: {product}")
    if product.get("url") is not None:
        if not product["url"].startswith(("/", "https://")):
            errors.append(f"Invalid product URL: {product['url']}")
        links.append((Path("products.html"), product["url"]))

for path, link in links:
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
    if not link or target not in published or not target.is_file():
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

if errors:
    raise SystemExit("\n".join(errors))
print(f"Checked {len(pages)} pages, {len(external)} external links and {len(products)} products.")
