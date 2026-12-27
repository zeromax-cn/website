export const $ = (selector) => document.querySelector(selector);

export function setup(sample, render) {
  const source = $("#source");
  const copy = $("#copy");
  const feedback = $("#feedback");
  let result;
  function update() {
    feedback.textContent = "";
    result = render(source.value, $("#mode").value, feedback);
    copy.disabled = !result.trim();
  }
  document.querySelector("main").addEventListener("input", update);
  $("#sample").onclick = () => {
    if ($("#rate")) $("#rate").value = "13";
    source.value = sample;
    update();
  };
  $("#clear").onclick = () => {
    source.value = "";
    update();
    source.focus();
  };
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(result);
      feedback.textContent = "已复制结果";
    } catch {
      feedback.textContent = "剪贴板不可用，请手动选择结果复制。";
    }
  };
  update();
}
