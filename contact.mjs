import { validateContact } from "./contact-validation.mjs";

const dialog = document.querySelector("#contact");
const form = dialog.querySelector("form");
const submit = form.querySelector(".send");
const status = form.querySelector('[role="status"]');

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
    status.textContent = error;
    form.elements.namedItem(field).focus();
    return;
  }

  submit.disabled = true;
  submit.textContent = "提交中…";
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
      status.textContent = "提交成功，感谢你的留言！";
    } else {
      status.textContent = result.error || "提交失败，请稍后重试。";
    }
  } catch {
    status.textContent = "无法确认提交结果，请稍后重试或直接发送邮件。";
  } finally {
    fields.forEach(field => { field.readOnly = false; });
    submit.disabled = false;
    submit.textContent = "提交需求";
  }
});
