"use strict";
const canvas = $("canvas");
const exportsList = document.querySelectorAll("[data-type]");
let image,
  nameBase,
  frame,
  selection = 0;

function render() {
  if (!image) return;
  const { width, height } = canvas;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0);
  const label = $("#mark").value.trim();
  for (const button of exportsList) button.disabled = !label;
  if (!label) return;
  ctx.save();
  const size = Math.max(1, Math.min(width, height) / 25);
  ctx.font = "600 " + size + "px sans-serif";
  ctx.fillStyle = $("#color").value;
  ctx.globalAlpha = $("#opacity").value / 100;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const gap = size * (6 - $("#density").value * 0.45);
  const maxWidth = Math.min(width, height) * 0.85;
  const dx = Math.min(ctx.measureText(label).width, maxWidth) + gap;
  const dy = size + gap;
  const angle = ($("#angle").value * Math.PI) / 180;
  const cos = Math.abs(Math.cos(angle)),
    sin = Math.abs(Math.sin(angle));
  const cols = Math.ceil((width * cos + height * sin) / (2 * dx));
  const rows = Math.ceil((width * sin + height * cos) / (2 * dy));
  ctx.translate(width / 2, height / 2);
  ctx.rotate(angle);
  for (let y = -rows; y <= rows; y++) {
    for (let x = -cols; x <= cols; x++) {
      ctx.fillText(label, (x + (y % 2) * 0.5) * dx, y * dy, maxWidth);
    }
  }
  ctx.restore();
}

picker.onchange = async () => {
  const file = picker.files[0];
  if (!file) return;
  picker.value = "";
  const id = ++selection;
  canvas.hidden = true;
  image = null;
  for (const button of exportsList) button.disabled = true;
  info.textContent = "正在读取…";
  try {
    const source = await decode(file);
    if (id !== selection) return;
    image = source;
    nameBase = file.name.replace(/\.[^.]+$/, "");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    render();
    canvas.hidden = false;
    info.textContent =
      file.name +
      " · " +
      canvas.width +
      " × " +
      canvas.height +
      " · JPEG 透明区域填白";
  } catch (error) {
    if (id === selection) info.textContent = error.message;
  }
};
$(".controls").oninput = () => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(render);
};
for (const button of exportsList) {
  button.onclick = async () => {
    render();
    if (button.disabled) return;
    const format = button.dataset.type;
    const name = nameBase + "-watermark." + format;
    let output = canvas;
    if (format === "jpeg") {
      output = canvas.cloneNode();
      const ctx = output.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(canvas, 0, 0);
    }
    try {
      download(await encode(output, format), name);
    } catch (error) {
      info.textContent = error.message;
    }
  };
}
