"use strict";
const format = $("#format");
const quality = $("#quality");
const scale = $("#scale");
const pack = $("#pack");
const results = $("#results");
let files = [],
  outputs = [],
  generation = 0,
  timer;

function bytes(n) {
  if (n < 1024) return n + " B";
  return n < 1048576
    ? (n / 1024).toFixed(1) + " KB"
    : (n / 1048576).toFixed(2) + " MB";
}

function comparison(before, after) {
  const change = ((after - before) / before) * 100;
  return (
    bytes(before) +
    " → " +
    bytes(after) +
    " (" +
    (change > 0 ? "+" : "") +
    change.toFixed(1) +
    "%)"
  );
}

async function convert(file, type, ratio, q) {
  const image = await decode(file);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
  const ctx = canvas.getContext("2d");
  if (type === "jpeg") {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return encode(canvas, type, q);
}

async function run(id) {
  const type = format.value,
    ratio = scale.value / 100,
    q = quality.value / 100;
  let before = 0,
    after = 0;
  for (const [index, file] of files.entries()) {
    const row = document.createElement("div");
    row.className = "row";
    const title = document.createElement("strong");
    title.textContent = file.name;
    const status = document.createElement("p");
    status.textContent = bytes(file.size) + " → 处理中…";
    row.append(title, status);
    results.append(row);
    try {
      const blob = await convert(file, type, ratio, q);
      if (id !== generation) return;
      const base = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[\\/:*?"<>|]/g, "_");
      const name = index + 1 + "-" + base + "." + type;
      outputs.push({ name, blob });
      before += file.size;
      after += blob.size;
      status.textContent = comparison(file.size, blob.size);
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "下载";
      button.onclick = () => download(blob, name);
      row.append(button);
    } catch (error) {
      if (id !== generation) return;
      status.textContent = error.message;
    }
    info.textContent =
      "已处理 " +
      (index + 1) +
      "/" +
      files.length +
      " · 成功 " +
      outputs.length +
      (before ? " · " + comparison(before, after) : "");
  }
  pack.disabled = !outputs.length;
}

function refresh() {
  const id = ++generation;
  clearTimeout(timer);
  quality.disabled = format.value === "png";
  outputs = [];
  results.replaceChildren();
  pack.disabled = true;
  info.textContent = files.length ? "正在处理…" : "可一次选择多张图片";
  if (files.length) timer = setTimeout(() => run(id), 180);
}
picker.onchange = () => {
  files.push(...picker.files);
  picker.value = "";
  refresh();
};
for (const control of [format, quality, scale]) control.oninput = refresh;
$("#clear").onclick = () => {
  files = [];
  refresh();
};

// ZIP32 store mode. Images are already compressed, so keep the original blobs.
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n;
});
async function archive(entries, id) {
  const parts = [],
    directory = [];
  let offset = 0,
    size = 0;
  const tooLarge = Error("超过 ZIP 大小限制，请分批下载");
  if (entries.length > 65535) throw tooLarge;
  for (const { name, blob } of entries) {
    const filename = new TextEncoder().encode(name);
    if (offset + blob.size + size + 76 + 2 * filename.length >= 2 ** 32)
      throw tooLarge;
    let crc = -1;
    for (const byte of new Uint8Array(await blob.arrayBuffer()))
      crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    if (id !== generation) return;
    const header = new DataView(new ArrayBuffer(30));
    header.setUint32(0, 0x04034b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 0x800, true); // UTF-8
    header.setUint16(12, 33, true); // 1980-01-01
    header.setUint32(14, ~crc, true);
    header.setUint32(18, blob.size, true);
    header.setUint32(22, blob.size, true);
    header.setUint16(26, filename.length, true);
    parts.push(header, filename, blob);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    new Uint8Array(central.buffer, 6, 26).set(new Uint8Array(header.buffer, 4));
    central.setUint32(42, offset, true);
    directory.push(central, filename);
    offset += 30 + filename.length + blob.size;
    size += 46 + filename.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}
pack.onclick = async () => {
  const id = generation;
  pack.disabled = true;
  try {
    const zip = await archive(outputs, id);
    if (zip && id === generation) download(zip, "zeromax-images.zip");
  } catch (error) {
    if (id === generation) info.textContent = error.message;
  } finally {
    if (id === generation) pack.disabled = false;
  }
};
