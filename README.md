# ZeroMax 官网

首页的 Contact 打开需求咨询表单。未启用 JavaScript 时，链接直接打开邮件客户端。
Cloudflare Workers 提供静态资源并处理同域 `POST /api/contact`，无需前端构建。

## Cloudflare 配置

1. 在 Resend 添加并验证发件域名 `zeromax.cn`，按提示配置 DNS。创建仅允许该域名发信的 Sending access API Key。发件人为 `ZeroMax <contact@zeromax.cn>`，收件人为 `hi@zeromax.cn`。
2. 在 Cloudflare 控制台进入 Workers & Pages → website → Settings → Variables and Secrets，添加下表中的运行时密钥，保存并部署。使用独立预览环境时需单独配置。

| 名称 | 类型 | 必填 | 值 |
| --- | --- | --- | --- |
| `RESEND_API_KEY` | Secret | 是 | Resend 生成的 API Key，禁止写入前端或提交到 Git |

3. 使用仓库中的 `wrangler.jsonc` 部署 Worker（例如 `npx wrangler@4 deploy`）。确认 `zeromax.cn` 指向该 Worker。配置文件已声明静态资源绑定 `ASSETS` 和限流绑定 `CONTACT_LIMITER`，均无需添加为环境变量。

静态资源采用 `.assetsignore` 白名单。新增公开文件时，请同步添加对应的 `!文件名` 条目。

限流按 Cloudflare 提供的客户端 IP 计数，每个边缘位置每 60 秒允许 5 次 JSON 提交尝试，超限返回 429。该限制为近似值，不是全球共享的硬配额。隐藏字段 `website` 应留空，填入内容时接口返回成功并跳过发信。请求体上限为 16 KiB。

## 测试

使用 Node.js 22 或更新版本。运行 `node --test` 执行模拟发信测试，运行 `npx wrangler@4 dev` 启动本地服务。需要真实发信时在本地 `.dev.vars` 中设置 `RESEND_API_KEY`，修改后重启。未配置密钥时有效留言返回 503。

```sh
base=http://localhost:8787

# 正常提交。配置密钥后会实际发送一封邮件，Resend 接受后返回 200 和 {"ok":true}
curl -i "$base/api/contact" -H 'Content-Type: application/json' \
  -d '{"name":"小王","contact":"wang@example.com","message":"想咨询产品开发，测试留言无需回复。","website":""}'

# 无效联系方式，预期 400
curl -i "$base/api/contact" -H 'Content-Type: application/json' \
  -d '{"name":"小王","contact":"bad@","message":"咨询"}'

# 蜜罐测试，预期 200 且不发信
curl -i "$base/api/contact" -H 'Content-Type: application/json' \
  -d '{"name":"小王","contact":"wechat_123","message":"咨询","website":"bot"}'
```

线上测试时将 `base` 改为 `https://zeromax.cn`。若返回 502，请检查 Resend 的发件域验证、密钥权限和发送记录。遇到超时可先查发送记录再重试，以免重复发送。
