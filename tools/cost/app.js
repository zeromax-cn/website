const find = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const amountBox = find("#amount"),
  defaultRate = find("#rate");
const resultBox = find("#result"),
  copyButton = find("#copy");
const sections = all("section");
let active = 0,
  grossMode = true,
  monthly = false,
  copyText;
const now = new Date();
all("[type=date]").forEach((field, i) => {
  field.value = new Date(
    Date.UTC(now.getFullYear(), now.getMonth() + i, i ? 0 : 1),
  )
    .toISOString()
    .slice(0, 10);
});
function select(button) {
  for (const sibling of button.parentElement.children)
    if (sibling.matches("button"))
      sibling.setAttribute("aria-pressed", sibling === button);
}
all("nav button").forEach(
  (button, i) =>
    (button.onclick = () => {
      select(button);
      active = i;
      sections.forEach((section, j) => (section.hidden = i !== j));
      render();
    }),
);
all(".switch button").forEach(
  (button, i) =>
    (button.onclick = () => {
      select(button);
      if (i < 2) {
        grossMode = !i;
        find("[for=amount]").textContent = grossMode
          ? "含税金额（元）"
          : "不含税金额（元）";
      } else monthly = i === 3;
      render();
    }),
);
all(".rates button").forEach(
  (button) =>
    (button.onclick = () => {
      defaultRate.value = button.textContent.slice(0, -1);
      render();
    }),
);
find("#clear").onclick = () => {
  amountBox.value = "";
  amountBox.focus();
  render();
};
function format(n) {
  const abs = n < 0n ? -n : n;
  return (
    (n < 0n ? "-" : "") +
    (abs / 100n).toLocaleString("en-US") +
    "." +
    String(abs % 100n).padStart(2, "0")
  );
}
function render() {
  const lines = [];
  resultBox.replaceChildren();
  copyButton.disabled = true;
  copyButton.textContent = "复制结果";
  function row(label, value, primary = false) {
    const div = document.createElement("div");
    div.className = primary ? "primary" : "line item";
    const strong = document.createElement("strong");
    strong.textContent = value;
    div.append(label, strong);
    resultBox.append(div);
    lines.push(label + "\t" + value);
  }
  const values = [...sections[active].querySelectorAll("input")].map(
    (field) => field.value,
  );
  try {
    if (active === 0) {
      all(".rates button").forEach((b) =>
        b.setAttribute(
          "aria-pressed",
          b.textContent === defaultRate.value + "%",
        ),
      );
      const { net, tax, gross, effective, rows } = vat(
        amountBox.value,
        defaultRate.value,
        grossMode,
      );
      row(
        grossMode ? "不含税合计（元）" : "含税合计（元）",
        format(grossMode ? net : gross),
        true,
      );
      row(
        grossMode ? "含税合计" : "不含税合计",
        format(grossMode ? gross : net),
      );
      row("增值税额", format(tax));
      row("综合税率", effective === null ? "—" : format(effective) + "%");
      const note = document.createElement("p");
      note.textContent =
        rows.length +
        " 行 · 逐行四舍五入到分。综合税率 = 税额合计 ÷ 不含税合计。";
      resultBox.append(note);
      if (rows.length > 1) {
        const details = document.createElement("details");
        const summary = document.createElement("summary");
        summary.textContent = "逐行明细（元）";
        const pre = document.createElement("pre");
        pre.textContent = [
          "不含税\t税额\t含税",
          ...rows.map((r) => r.map(format).join("\t")),
        ].join("\n");
        details.append(summary, pre);
        resultBox.append(details);
        lines.push(pre.textContent);
      }
    } else if (active === 1) {
      const fees = estimate(...values);
      row("含税估算价（元）", format(fees[5]), true);
      ["下浮金额", "下浮后价格", "安全文明施工费", "规费", "税金"].forEach(
        (label, i) => row(label, format(fees[i])),
      );
    } else {
      const s = schedule(...values, monthly);
      row("合同工期", s.days + " 天", true);
      row("顺延后结束日期", s.finish);
      row("分摊期数", s.periods + (monthly ? " 个月" : " 天"));
      row(monthly ? "每月基础费用" : "每日基础费用", format(s.each) + " 元");
      if (s.extra)
        row(
          "前 " + (s.extra < 0n ? -s.extra : s.extra) + " 期每期调整",
          s.extra < 0n ? "−0.01 元" : "+0.01 元",
        );
    }
    copyText = lines.join("\n");
    copyButton.disabled = false;
  } catch (error) {
    resultBox.textContent = error.message;
  }
}
copyButton.onclick = async () => {
  try {
    await navigator.clipboard.writeText(copyText);
    copyButton.textContent = "已复制";
  } catch {
    const box = document.createElement("textarea");
    box.value = copyText;
    box.readOnly = true;
    resultBox.append(box);
    box.select();
    if (document.execCommand("copy")) {
      box.remove();
      copyButton.textContent = "已复制";
    } else copyButton.textContent = "请手动复制";
  }
};
document.addEventListener("input", render);
render();
