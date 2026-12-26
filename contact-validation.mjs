export function validateContact(data) {
  const read = key => typeof data?.[key] === "string" ? data[key].trim() : "";
  const name = read("name");
  const contact = read("contact");
  const message = read("message");

  if (!name || name.length > 50 || /[\r\n]/.test(name)) {
    return { field: "name", error: "请输入称呼，最多 50 个字符。" };
  }
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const wechat = /^[a-zA-Z][\w-]{5,19}$/;
  if (contact.length > 254 || !(email.test(contact) || wechat.test(contact))) {
    return { field: "contact", error: "请输入有效邮箱，或以字母开头的 6–20 位微信号。" };
  }
  if (!message || message.length > 2000) {
    return { field: "message", error: "请简述需求，最多 2000 个字符。" };
  }
  return { value: { name, contact, message } };
}
