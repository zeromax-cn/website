"use strict";
const input = $("textarea");
const tree = $("#tree");
let timer;

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const temp = document.createElement("textarea");
    temp.value = text;
    document.body.append(temp);
    temp.select();
    const copied = document.execCommand("copy");
    temp.remove();
    if (!copied) {
      info.textContent = "无法访问剪贴板";
      return;
    }
  }
  info.textContent =
    text === input.value ? "已复制 JSON" : "已复制路径 " + text;
}

// Keep the validated source tokens so large integers and duplicate keys survive formatting.
function tokenize(source) {
  return source.match(/"(?:\\.|[^"\\])*"|[{}\[\],:]|[^\s{}\[\],:"]+/g);
}

function pretty(tokens) {
  let depth = 0;
  const lines = [];
  const newline = () => "\n" + "  ".repeat(depth);
  tokens.forEach((token, i) => {
    if ("[{".includes(token) && !"]}".includes(tokens[i + 1])) {
      depth++;
      lines.push(token, newline());
    } else if ("]}".includes(token) && !"[{".includes(tokens[i - 1])) {
      depth--;
      lines.push(newline(), token);
    } else if (token === ",") lines.push(",", newline());
    else lines.push(token === ":" ? ": " : token);
  });
  return lines.join("");
}

function showTree(tokens) {
  let i = 0;
  function node(key, path, depth) {
    const value = tokens[i++];
    const array = value === "[";
    const group = array || value === "{";
    const item = document.createElement(group ? "details" : "div");
    const row = group ? document.createElement("summary") : item;
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = key;
    button.title = "复制路径 " + path;
    button.onclick = (e) => {
      e.preventDefault();
      copyText(path);
    };
    row.append(button, " ");
    if (group) {
      const children = document.createElement("div");
      let count = 0;
      while (tokens[i] !== "]" && tokens[i] !== "}") {
        const label = array ? String(count) : tokens[i++];
        if (!array) i++; // colon
        const field = array ? label : JSON.parse(label);
        const suffix =
          !array && /^[A-Za-z_$][\w$]*$/.test(field)
            ? "." + field
            : "[" + label + "]";
        children.append(node(label, path + suffix, depth + 1));
        count++;
        if (tokens[i] === ",") i++;
      }
      row.append(value + count + tokens[i++]);
      item.open = depth < 2;
      item.append(row, children);
    } else {
      const span = document.createElement("span");
      span.className = value.startsWith('"') ? "string" : "literal";
      span.textContent = value;
      row.append(span);
    }
    return item;
  }
  tree.append(node("$", "$", 0));
}

function processJson(action) {
  clearTimeout(timer);
  tree.replaceChildren();
  const source = input.value;
  try {
    JSON.parse(source);
  } catch (error) {
    info.textContent = source.trim()
      ? "JSON 无效 · " + error.message
      : "请先输入 JSON";
    return;
  }
  const tokens = tokenize(source);
  // Bound indentation growth and recursive DOM construction before rendering.
  let depth = 0;
  for (const token of tokens) {
    if (token === "[" || token === "{") depth++;
    if (token === "]" || token === "}") depth--;
    if (depth > 128) {
      info.textContent = "JSON 有效，但嵌套超过 128 层，无法完整显示";
      return;
    }
  }
  info.textContent = "JSON 有效 · 点击字段复制路径";
  try {
    if (action === "pretty") input.value = pretty(tokens);
    if (action === "minify") input.value = tokens.join("");
    if (action === "copy") copyText(source);
    showTree(tokens);
  } catch {
    info.textContent = "JSON 有效，但嵌套过深，无法完整显示";
  }
}
input.oninput = () => {
  clearTimeout(timer);
  tree.replaceChildren();
  info.textContent = "正在校验…";
  timer = setTimeout(processJson, 180);
};
for (const button of document.querySelectorAll(".row button")) {
  button.onclick = () => {
    if (button.id === "sample")
      input.value =
        '{"tools":["水印","JSON","压缩"],"offline":true,"uploads":0}';
    processJson(button.id);
  };
}
