"""Check static pages using Cloudflare's extensionless HTML routes."""
import json
import re
import subprocess
import xml.etree.ElementTree as ET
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


desktop_routes = {f"/p/{slug}/" for slug in ("costdoc", "tickets", "receipt", "auditdesk", "hirelens")}
web_routes = {
    "/tools/cost/": "BusinessApplication",
    "/tools/invoice-tax/": "BusinessApplication",
    "/tools/resume-redact/": "BusinessApplication",
    "/tools/json/": "DeveloperApplication",
    "/tools/image-compress/": "MultimediaApplication",
    "/tools/watermark/": "MultimediaApplication",
}


def reject_constant(value):
    # Python accepts NaN and Infinity by default, but JSON does not.
    raise ValueError(f"Invalid JSON constant: {value}")


def check_metadata(path, page):
    route = "/" + (path.as_posix().removesuffix("index.html") if path.name == "index.html"
                   else path.with_suffix("").as_posix())
    url = origin + route
    head = page.find("head")

    def require(condition, field):
        if not condition:
            errors.append(f"{path}: invalid or missing {field}")

    def meta(key):
        attr = "property" if key.startswith("og:") else "name"
        tags = head.findall(f"meta[@{attr}='{key}']")
        require(len(tags) == 1 and tags[0].get("content", "").strip(), key)
        return tags[0].get("content") if tags else None

    require([link.get("href") for link in head.findall("link[@rel='canonical']")] == [url], "canonical")
    require(meta("og:site_name") == "ZeroMax", "og:site_name")
    require(meta("og:locale") == ("en_US" if page.get("lang") == "en" else "zh_CN"), "og:locale")
    meta("og:image:alt")
    require(meta("og:url") == url, "og:url")
    guide = route.startswith("/guides/") and route != "/guides/"
    require(meta("og:type") == ("article" if guide else "website"), "og:type")
    require(meta("twitter:card") == "summary", "twitter:card")
    title = head.findtext("title", "").strip()
    description = meta("description")
    for prefix in ("og", "twitter"):
        require(meta(f"{prefix}:title") == title, f"{prefix}:title")
        require(meta(f"{prefix}:description") == description, f"{prefix}:description")
        require(meta(f"{prefix}:image") == origin + "/share.png", f"{prefix}:image")

    types = {"WebPage"}
    if route == "/":
        types = {"Organization", "WebSite"}
    elif route == "/offline-trust/":
        types = {"TechArticle", "FAQPage"}
    elif guide:
        types = {"Article", "FAQPage"}
        require(page.find(".//details") is not None, "guide FAQ")
        require(pages[Path("guides/index.html")].find(f".//a[@href='{route}']") is not None, "guide index link")
    elif route.startswith("/solutions/"):
        types.add("FAQPage")
    elif route in desktop_routes:
        types = {"SoftwareApplication", "FAQPage"}
    elif route in web_routes:
        types = {"WebApplication"}

    scripts = head.findall("script[@type='application/ld+json']")
    require(len(scripts) == len(types), "JSON-LD script count")
    for script in scripts:
        try:
            data = json.loads(script.text or "", parse_constant=reject_constant)
        except ValueError as exc:
            errors.append(f"{path}: invalid JSON-LD: {exc}")
            continue
        if not isinstance(data, dict):
            errors.append(f"{path}: expected a JSON-LD object")
            continue
        kind = data.get("@type")
        require(data.get("@context") == "https://schema.org", "@context")
        require(data.get("url") == url, "JSON-LD url")
        require(kind in types, f"JSON-LD type {kind}")
        types.discard(kind)
        if kind != "FAQPage":
            require(data.get("name", "").strip(), "name")
        if kind == "Organization":
            require(data.get("logo") == origin + "/share.png", "logo")
        elif kind == "FAQPage":
            visible = [(d.findtext("summary"), d.findtext("p")) for d in page.findall(".//details")]
            if not visible:
                section = page.find(".//section[@id='privacy']")
                visible = [(section.findtext("h2"), section.findtext("p"))]
            expected = [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
                        for q, a in visible]
            require(data.get("mainEntity") == expected and all(q and a for q, a in visible), "visible FAQ")
        else:
            require(data.get("description") == description, "JSON-LD description")
        if kind == "Article":
            require(data.get("headline") == page.findtext(".//h1") and data.get("headline"), "headline")
            require(data.get("image") == origin + "/share.png", "article image")
            require(data.get("mainEntityOfPage") == url, "mainEntityOfPage")
        if kind in ("SoftwareApplication", "WebApplication"):
            require(data.get("applicationCategory") == web_routes.get(route, "BusinessApplication"), "applicationCategory")
            features = data.get("featureList", [])
            if kind == "SoftwareApplication":
                require(set(data.get("operatingSystem", [])) == {"macOS", "Windows"}, "operatingSystem")
                require("本地离线运行" in features, "offline feature")
            else:
                require(data.get("operatingSystem") == "Any" and data.get("browserRequirements"), "browser support")
                require(data.get("isAccessibleForFree") is True, "isAccessibleForFree")
                require(data.get("offers") == {"@type": "Offer", "price": "0", "priceCurrency": "CNY"}, "free offer")
                require(any("浏览器本地运行" in item for item in features), "browser-local feature")
    require(not types, f"JSON-LD types {types}")


receipt_peak_mib = "43.70"
trust = pages[Path("offline-trust/index.html")]
rows = [row for row in trust.iter("tr") if row.find("th/a[@href='/p/receipt/']") is not None]
if len(rows) != 1 or rows[0].findtext("td[last()]", "").strip() != receipt_peak_mib:
    errors.append(f"offline-trust: expected Receipt peak memory of {receipt_peak_mib} MiB")

# Each industry page must quote the corresponding offline evaluation row.
industries = {
    "finance-reconciliation": ["tickets", "receipt"],
    "audit-compliance": ["auditdesk"],
    "hr-privacy-screening": ["hirelens"],
    "cost-engineering": ["costdoc"],
}
for industry, slugs in industries.items():
    solution = pages[Path(f"solutions/{industry}/index.html")]
    samples = [" ".join("".join(p.itertext()).split()) for p in solution.findall(".//p[@class='sample']")]
    expected_samples = []
    for slug in slugs:
        rows = trust.findall(f".//th/a[@href='/p/{slug}/']/../..")
        if len(rows) != 1 or len(rows[0].findall("td")) != 3:
            errors.append(f"offline-trust: invalid benchmark row for {slug}")
            continue
        name = rows[0].findtext("th/a")
        count, average, peak = [cell.text.strip() for cell in rows[0].findall("td")]
        expected_samples.append(f"{name} · {count} 份样本 · 平均 {average} ms/份 · 峰值内存 {peak} MiB")
    if sorted(samples) != sorted(expected_samples):
        errors.append(f"{industry}: benchmark mismatch, expected {expected_samples}")


for path, page in pages.items():
    check_metadata(path, page)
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
rules = Path(".assetsignore").read_text().splitlines()
if "*" in rules and "!**/" not in rules and any(path.parent != Path(".") for path in pages):
    errors.append("Allow directory traversal with !**/ so Workers can publish nested pages")
published = {Path(line[1:]) for line in rules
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
    if not all(locale.get(key) for locale in (product, product["en"]) for key in ("name", "description")) or product["status"] not in ("内测中", "即将发布", "规划中", "已上线", "可试用", "预约演示"):
        errors.append(f"Invalid product: {product}")
    if product.get("url") is not None:
        if not product["url"].startswith(("/", "https://")):
            errors.append(f"Invalid product URL: {product['url']}")
        links.append((Path("products.html"), product["url"]))

# Include links constructed by the downloads page, in either release format.
manifest = Path("downloads/releases.json")
links.append((Path("downloads/index.html"), "/downloads/releases.json"))
for release in json.loads(manifest.read_text()):
    if release.get("changelog_url"):
        links.append((manifest, release["changelog_url"]))
    for package in release.get("artifacts", release.get("downloads", [])):
        links.append((manifest, package["url"]))

# Download cards are also the fragment targets for desktop landing pages.
catalog = pages[Path("downloads/index.html")].find(".//div[@id='catalog']")
for card in catalog.findall("article"):
    slug = card.get("id")
    route = f"/p/{slug}/"
    if card.find(f".//a[@class='details'][@href='{route}']") is None:
        errors.append(f"Missing details link for {slug}")
    if pages[Path("index.html")].find(f".//a[@href='{route}']") is None:
        errors.append(f"Missing homepage link for {slug}")
    landing = pages.get(Path(f"p/{slug}/index.html"))
    if slug != "costdoc" and (landing is None or landing.find(f".//a[@href='/downloads/#{slug}']") is None):
        errors.append(f"Missing download link for {slug}")

# Ensure both discovery files cover the same canonical, public pages.
locations = [node.text for node in ET.parse("sitemap.xml").iterfind(".//{*}loc")]
references = re.findall(r"\]\(([^)]+)\)", Path("llms.txt").read_text())
for name, urls in (("sitemap.xml", locations), ("llms.txt", references)):
    links.extend((Path(name), url) for url in urls)
if len(locations) != len(set(locations)):
    errors.append("Duplicate sitemap URL")
expected = {
    f"{origin}/{path.as_posix().removesuffix('index.html') if path.name == 'index.html' else path.with_suffix('').as_posix()}"
    for path in pages if path.name != "404.html"
}
if set(locations) != expected:
    errors.append(f"Sitemap differs from public routes: {set(locations) ^ expected}")
if expected - set(references):
    errors.append(f"Missing from llms.txt: {expected - set(references)}")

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
