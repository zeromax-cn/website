import { chinese } from "./language.js";
import { validateContact } from "./contact-validation.mjs";

const dialog = document.querySelector("#contact");
const form = dialog.querySelector("form");
const submit = form.querySelector(".send");
const status = form.querySelector('[role="status"]');

document.addEventListener("languagechange", () => {
  status.textContent = "";
  if (submit.disabled) submit.textContent = chinese() ? "提交中…" : "Sending…";
});

if (dialog.showModal) {
  document.querySelector("#open-contact").addEventListener("click", event => {
    event.preventDefault();
    dialog.showModal();
  });
}
dialog.querySelector(".close").addEventListener("click", () => dialog.close());
form.addEventListener("input", () => { status.textContent = ""; });

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const data = Object.fromEntries(new FormData(form));
  const { error, field } = validateContact(data);
  if (error) {
    const errors = {
      name: "Enter a name of up to 50 characters.",
      contact: "Enter a valid email or a 6–20 character WeChat ID starting with a letter.",
      message: "Describe your project in up to 2,000 characters.",
    };
    status.textContent = chinese() ? error : errors[field];
    form.elements.namedItem(field).focus();
    return;
  }

  submit.disabled = true;
  submit.textContent = chinese() ? "提交中…" : "Sending…";
  status.textContent = "";
  const fields = form.querySelectorAll("input, textarea");
  fields.forEach(field => { field.readOnly = true; });
  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (response.ok && result.ok) {
      form.reset();
      status.textContent = chinese() ? "提交成功，感谢你的留言！" : "Thanks for your message!";
    } else {
      status.textContent = chinese() ? result.error || "提交失败，请稍后重试。"
        : response.status === 429 ? "Please wait a minute before trying again."
        : "Unable to send. Try again later or email us.";
    }
  } catch {
    status.textContent = chinese() ? "无法确认提交结果，请稍后重试或直接发送邮件。" : "Delivery is unconfirmed. Try again later or email us.";
  } finally {
    fields.forEach(field => { field.readOnly = false; });
    submit.disabled = false;
    submit.textContent = chinese() ? "提交需求" : "Send inquiry";
  }
});
