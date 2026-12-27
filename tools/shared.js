"use strict";
const $ = (selector) => document.querySelector(selector);
const info = $("#info");
const picker = $("#files");

for (const slider of document.querySelectorAll("input[type=range]")) {
  function update() {
    slider.previousElementSibling.textContent =
      slider.value + slider.dataset.unit;
  }
  slider.addEventListener("input", update);
  update();
}

async function decode(file) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw Error("请选择 PNG、JPEG 或 WebP 图片");
  }
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return image;
  } catch {
    throw Error("图片无法读取");
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

function encode(canvas, format, quality = 0.95) {
  const mime = "image/" + format;
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob || blob.type !== mime)
          reject(Error("导出失败，请缩小图片或更换格式"));
        else resolve(blob);
      },
      mime,
      quality,
    );
  });
}

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
