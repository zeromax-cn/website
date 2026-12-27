import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.mjs";

const valid = { name: " 小王 ", contact: "wang@example.com", message: "咨询产品开发" };

function send(body, env = {}) {
  return worker.fetch(new Request("https://zeromax.cn/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": "192.0.2.1" },
    body: JSON.stringify(body),
  }), {
    CONTACT_LIMITER: { limit: () => ({ success: true }) },
    ...env,
  });
}

test("reject invalid data before sending", async () => {
  for (const patch of [{ name: " " }, { contact: "bad@" }, { contact: "user_123" }, { message: 42 }, { message: " " }]) {
    assert.equal((await send({ ...valid, ...patch })).status, 400);
  }
  assert.equal((await send({ message: "x".repeat(16384) })).status, 413);
  assert.equal((await send(valid)).status, 503);
});

test("silently accept the honeypot without a key", async () => {
  assert.deepEqual(await (await send({ ...valid, website: "bot" })).json(), { ok: true });
});

test("limit by Cloudflare client IP", async () => {
  const response = await send(valid, {
    CONTACT_LIMITER: { limit({ key }) {
      assert.equal(key, "192.0.2.1");
      return { success: false };
    } },
  });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
});

test("send email contacts as plain text to the fixed recipient", async t => {
  const api = t.mock.method(globalThis, "fetch", () => Response.json({ id: "test" }));
  for (const contact of [valid.contact, "wang+trial@example.com"]) {
    const response = await send({ ...valid, contact }, { RESEND_API_KEY: "test-key" });
    assert.equal(response.status, 200);
    const [url, options] = api.mock.calls.at(-1).arguments;
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer test-key");
    const mail = JSON.parse(options.body);
    assert.deepEqual(mail.to, ["hi@zeromax.cn"]);
    assert.equal(mail.text, `称呼：小王\n邮箱：${contact}\n\n需求简述：\n咨询产品开发`);
  }
});

test("do not expose provider errors", async t => {
  t.mock.method(globalThis, "fetch", () => new Response("private", { status: 403 }));
  const response = await send(valid, { RESEND_API_KEY: "test-key" });
  assert.equal(response.status, 502);
  assert.doesNotMatch(await response.text(), /private/);
});
