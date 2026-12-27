"""Reject cross-origin subresources and budget cold homepage loads."""
import re
import shutil
from pathlib import Path
from urllib.parse import urljoin, urlsplit

import html5lib
import tinycss2
from playwright.sync_api import sync_playwright
from tool_checks import check_tools

origin = "https://zeromax.cn"
errors = []


def check(path, value):
    url = urljoin(origin + "/", value.strip().replace("\\", "/"))
    if not url.startswith((origin + "/", "data:", "blob:")):
        errors.append(f"{path}: external resource {value}")


def css(path, tokens, strings=False):
    for token in tokens:
        if token.type == "url" or (strings and token.type == "string"):
            check(path, token.value)
        elif token.type == "function":
            css(path, token.arguments, token.lower_name in ("url", "image-set", "-webkit-image-set"))
        elif token.type == "at-keyword":
            strings = token.lower_value == "import"
        elif getattr(token, "content", None):
            css(path, token.content)
        elif token.type == "literal" and token.value == ";":
            strings = False


for path in Path(".").rglob("*"):
    if any(part.startswith(".") or part == "node_modules" for part in path.parts):
        continue
    if path.suffix == ".css":
        css(path, tinycss2.parse_component_value_list(path.read_text()))
    if path.suffix not in (".html", ".svg"):
        continue
    for node in html5lib.parse(path.read_bytes(), namespaceHTMLElements=False).iter():
        tag = str(node.tag).split("}")[-1]
        if tag == "style":
            css(path, tinycss2.parse_component_value_list(node.text or ""))
        if tag == "img" and not (node.get("width") and node.get("height")):
            errors.append(f"{path}: missing image dimensions")
        for key, value in node.attrib.items():
            attr = key.split("}")[-1]
            if attr == "style":
                css(path, tinycss2.parse_component_value_list(value))
            if attr in ("srcset", "imagesrcset"):
                for candidate in re.split(r",\s*", value):
                    if candidate.strip():
                        check(path, candidate.split()[0])
            if attr == "href" and (tag in ("a", "area") or node.get("rel", "").lower() == "canonical"):
                continue
            if attr in ("src", "href", "poster", "background") or (tag == "object" and attr == "data"):
                check(path, value)

if errors:
    raise SystemExit("\n".join(errors))


# Serve local bytes only. Intercept runtime requests including module imports.
def serve(route):
    url = route.request.url
    if not url.startswith(origin + "/"):
        errors.append(f"Unexpected request: {url}")
        return route.abort()
    path = Path(urlsplit(url).path.lstrip("/") or "index.html")
    if not path.is_file() or not path.resolve().is_relative_to(Path.cwd()):
        errors.append(f"Missing resource: {url}")
        return route.abort()
    requests.append(path)
    route.fulfill(path=path)


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("google-chrome") or shutil.which("chromium"))
    for width in (390, 1440):
        requests = []
        page = browser.new_page(locale="zh-CN", viewport={"width": width, "height": 844})
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/*", serve)
        page.goto(origin, wait_until="networkidle")
        # Headless browsers may omit tab icons.
        for href in page.locator('link[rel="icon"]').evaluate_all("links => links.map(link => link.href)"):
            icon = Path(urlsplit(href).path.lstrip("/"))
            if icon not in requests:
                requests.append(icon)
        total = 0
        for path in requests:
            size = path.stat().st_size
            total += size
            limit = 17 * 1024 if path == Path("index.html") else 4 * 1024
            if size > limit:
                errors.append(f"{path}: {size} bytes exceeds {limit}")
        print(width, requests, total, "bytes")
        if total > 20 * 1024 or len(requests) > 3:
            errors.append(f"Home: {total} bytes, {len(requests)} requests exceed 20 KiB / 3 requests")
        page.click("#open-contact")
        page.wait_for_selector("dialog[open] .send:enabled", timeout=5000)
        page.close()
    page = browser.new_page(locale="zh-CN")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", serve)
    check_tools(page, origin)
    page.close()
    browser.close()

if errors:
    raise SystemExit("\n".join(errors))
