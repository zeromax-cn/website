export function validateContact(data) {
  const read = key => typeof data?.[key] === "string" ? data[key].trim() : "";
  const name = read("name");
  const contact = read("contact");
  const message = read("message");

  if (!name || name.length > 50 || /[\r\n]/.test(name)) {
    return { field: "name", error: "请输入称呼，最多 50 个字符。" };
  }
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (contact.length > 254 || !email.test(contact)) {
    return { field: "contact", error: "请输入有效的电子邮箱地址。" };
  }
  if (!message || message.length > 2000) {
    return { field: "message", error: "请简述需求，最多 2000 个字符。" };
  }
  return { value: { name, contact, message } };
}
