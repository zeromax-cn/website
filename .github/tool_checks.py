"""Exercise each tool through its real controls using the local-only page fixture."""
from playwright.sync_api import expect


def check_tools(page, origin):
    def open_tool(slug):
        page.goto(f"{origin}/tools/{slug}/index.html")

    locate = page.locator
    open_tool("cost")
    page.fill("#amount", "  ")
    expect(locate("#result")).to_have_text("请输入金额")
    page.fill("#amount", "1\n2 100.0001%")
    expect(locate("#result")).to_contain_text("第 2 行")
    expect(locate("#copy")).to_be_disabled()
    page.fill("#amount", "1.00 100%")
    expect(locate("#result")).to_contain_text("0.50")
    expect(locate("#copy")).to_be_enabled()

    open_tool("invoice-tax")
    page.click("#clear")
    expect(locate("#copy")).to_be_disabled()
    page.fill("#source", "10,000,000,000")
    expect(locate("#feedback")).to_contain_text("第 1 行")
    page.fill("#source", "9,999,999,999.99")
    expect(locate("#gross")).to_have_text("¥9,999,999,999.99")
    page.fill("#rate", "")
    expect(locate("#gross")).to_have_text("—")
    expect(locate("#copy")).to_be_disabled()

    open_tool("resume-redact")
    page.fill("#source", "138000000000")
    expect(locate("#preview")).to_have_value("138000000000")
    page.fill("#source", "１３８００００００００")
    expect(locate("#preview")).to_have_value("【手机号】")
    page.select_option("#mode", "erase")
    expect(locate("#preview")).to_have_value("")
    expect(locate("#copy")).to_be_disabled()
    page.click("#clear")
    expect(locate("#feedback")).to_be_empty()

    open_tool("json")
    for source, message in [(" ", "请先输入"), ("[1,]", "JSON 无效"),
                            ("[" * 129 + "]" * 129, "嵌套超过")]:
        page.fill("textarea", source)
        page.click("#pretty")
        expect(locate("#info")).to_contain_text(message)
        expect(locate("textarea")).to_have_value(source)
        expect(locate("#tree")).to_be_empty()
    source = '{"a":9007199254740993,"a":[null,"[]"]}'
    page.fill("textarea", source)
    page.click("#pretty")
    expect(locate("#tree")).to_contain_text("9007199254740993")
    page.click("#minify")
    expect(locate("textarea")).to_have_value(source)

    # Generate a one-pixel PNG to exercise minimum dimensions and actual encoders.
    pixel = {"name": "小图.png", "mimeType": "image/png",
             "buffer": page.screenshot(clip={"x": 0, "y": 0, "width": 1, "height": 1})}
    corrupt = dict(pixel, buffer=b"broken")
    unsupported = dict(pixel, mimeType="text/plain", name="text.txt")
    open_tool("image-compress")
    page.click("#clear")
    expect(locate("#pack")).to_be_disabled()
    page.select_option("#format", "png")
    locate("#scale").fill("5")
    page.set_input_files("#files", [corrupt, unsupported, pixel])
    expect(locate("#info")).to_contain_text("3/3 · 成功 1")
    expect(locate("#results")).to_contain_text("图片无法读取")
    expect(locate("#results")).to_contain_text("请选择 PNG")
    expect(locate("#pack")).to_be_enabled()
    page.click("#clear")
    expect(locate("#results")).to_be_empty()
    expect(locate("#pack")).to_be_disabled()

    open_tool("watermark")
    export = locate('[data-type="png"]')
    page.set_input_files("#files", [])
    expect(export).to_be_disabled()
    page.set_input_files("#files", pixel)
    expect(locate("#info")).to_contain_text("1 × 1")
    page.fill("#mark", "  ")
    expect(export).to_be_disabled()
    page.fill("#mark", "印" * 80)
    expect(export).to_be_enabled()
    with page.expect_download() as event:
        export.click()
    assert event.value.failure() is None
    page.set_input_files("#files", corrupt)
    expect(locate("#info")).to_have_text("图片无法读取")
    expect(export).to_be_disabled()
    expect(locate("canvas")).to_be_hidden()
    print("Browser boundary checks passed for all six tools.")
