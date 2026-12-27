# 下载清单发布

网站只托管静态页面和清单。先将签名后的安装包上传到正式下载源，确认各 URL 可以直接下载，再更新本目录的 releases.json。不要提交 ZIP、安装程序、私钥或带临时凭据的 URL。

## 两种兼容格式

1. 维护本站 JSON 数组。每条记录包含 product_id、name、tagline、version、release_date（YYYY-MM-DD）、status、artifacts 和 changelog_url。未发布时使用 coming_soon、空数组和 null 版本及日期。发布时改为 available 并填写版本。artifacts 每项包含 platform（macos-arm64、macos-x64 或 windows-x64）、filename、url、size_mb（字节数除以 1048576）和 sha256（64 位十六进制）。没有对应包的平台仍可邮件预约。
2. 可直接用 MonoMatrix 的输出覆盖本文件。在 MonoMatrix 根目录运行以下命令，将示例域名替换为真实下载源。

```sh
python deploy/release_verify.py release-files --base-url https://example.org/downloads
```

将汇总目录中的 releases.json 复制到本站 downloads/。manifest.mjs 会读取 product、version、downloads，自动把 target 的 macos-x86_64 映射为 macos-x64，将 size 从字节换算为 MB。导出数据不含发布日期，页面会省略日期，使用内置产品文案及 /changelog/。缺失产品或无有效包时不提供下载。使用 --product 或 --target 生成的部分清单会让未包含的平台回到预约状态，正式发布前请检查覆盖范围。默认 /downloads 路径仅适用于该路径已另行配置安装包托管的环境。

## 提交前

运行 node --test、python scripts/build_sitemap.py、python .github/check.py、npx --yes html-validate@11.30.0 '**/*.html' 和 npx --yes wrangler@4 deploy --dry-run。用 Wrangler 本地预览各平台，核对文件名、大小及 SHA256。目标文件变化时须重新生成清单。
