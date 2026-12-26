import { validateContact } from "./contact-validation.mjs";

const failure = (status, error, headers) => Response.json({ error }, { status, headers });
const accepted = () => Response.json({ ok: true });

async function handleContact(request, env) {
  if (request.method !== "POST") {
    return failure(405, "请使用 POST 请求。", { Allow: "POST" });
  }
  if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(415, "请使用 JSON 格式。");
  }

  const key = request.headers.get("CF-Connecting-IP") || "unknown";
  const { success } = await env.CONTACT_LIMITER.limit({ key });
  if (!success) return failure(429, "提交过于频繁，请一分钟后重试。", { "Retry-After": "60" });

  let data;
  try {
    const buffer = new Uint8Array(16384);
    let size = 0;
    for await (const chunk of request.body) {
      if (size + chunk.length > buffer.length) return failure(413, "请求过大。");
      buffer.set(chunk, size);
      size += chunk.length;
    }
    data = JSON.parse(new TextDecoder().decode(buffer.subarray(0, size)));
  } catch {
    return failure(400, "请求内容无效。");
  }
  if (data?.website) return accepted();

  const { value, error } = validateContact(data);
  if (error) return failure(400, error);
  if (!env.RESEND_API_KEY) return failure(503, "留言服务暂不可用，请直接发送邮件。");

  const { name, contact, message } = value;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "ZeroMax <contact@zeromax.cn>",
      to: ["hi@zeromax.cn"],
      subject: "ZeroMax 官网需求咨询",
      text: `称呼：${name}\n邮箱 / 微信：${contact}\n\n需求简述：\n${message}`,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return failure(502, "邮件发送失败，请稍后重试。");
  return accepted();
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/contact") return env.ASSETS.fetch(request);
    try {
      return await handleContact(request, env);
    } catch {
      return failure(503, "暂时无法确认提交结果，请稍后重试或直接发送邮件。");
    }
  },
};
