import { chinese } from '/language.js';
import { normalize } from './manifest.mjs';

const text = (zh, en) => chinese() ? zh : en;
const catalog = document.querySelector('#catalog');
const buttons = document.querySelectorAll('#platforms button');
const notice = document.querySelector('#notice');
const feedback = document.querySelector('#feedback');
let selected = buttons[0];
let products;
let timer;

function element(tag, label, className) {
  const node = document.createElement(tag);
  if (label) node.textContent = label;
  if (className) node.className = className;
  return node;
}

function link(url, label, style) {
  const anchor = element('a', label, style);
  anchor.href = url;
  return anchor;
}

const symbols = {
  costdoc: 'M3 21h18M5 21V7l9-4v18m0-12h5v12M9 9v1m0 4v1m8-2v1',
  tickets: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2',
  receipt: 'M5 3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2-3 2ZM9 10h6m-6 4h4',
  auditdesk: 'M9 4H5v17h14V4h-4M9 2h6v4H9Zm0 11 2 2 4-5',
  hirelens: 'M15 10a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-1 4 6 6M8 10h4m-2-2v4',
};

function renderCard(product) {
  const file = product.artifacts.find(item => item.platform === selected.value);
  const name = text(product.name, product.english);
  const box = catalog.querySelector('#' + product.id);
  const details = box.querySelector('.details');
  box.replaceChildren();
  const title = element('div', '', 'title');
  const icon = element('span', '', 'icon');
  icon.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', symbols[product.id]);
  svg.append(path);
  icon.append(svg);
  title.append(icon, element('h2', name));
  const state = file ? [product.version, product.date].filter(Boolean).join(' · ') :
    text('即将发布', 'Coming soon');
  title.append(element('span', state, 'status'));
  box.append(title, element('p', text(product.tagline, product.summary)));
  const actions = element('div', '', 'actions');
  if (file) {
    box.append(element('small', file.filename));
    const checksum = element('div', '', 'command');
    const copy = element('button', text('复制 SHA256', 'Copy SHA256'));
    copy.type = 'button';
    checksum.append(element('code', file.sha256), copy);
    box.append(checksum);
    actions.append(link(file.url, text('下载', 'Download') + ' · ' + file.size_mb.toFixed(1) + ' MB ↓', 'btn primary'));
    if (product.changelog) actions.append(link(product.changelog, text('更新日志', 'Changelog')));
  } else {
    const subject = [text('预约试用', 'Trial request'), name, selected.textContent].join(' · ');
    actions.append(link('mailto:hi@zeromax.cn?subject=' + encodeURIComponent(subject),
      text('预约试用', 'Request trial'), 'btn'));
  }
  details.textContent = text('查看详情', 'View details');
  details.setAttribute('aria-label', name + ' · ' + details.textContent);
  actions.append(details);
  box.append(actions);
}

function render() {
  if (products === undefined) {
    notice.textContent = text('正在读取版本信息…', 'Loading releases…');
    return;
  }
  notice.textContent = products ? '' : text('无法读取版本信息，请刷新或通过邮件咨询。', 'Releases unavailable. Refresh or contact us by email.');
  (products || normalize([])).forEach(renderCard);
}

for (const button of buttons) {
  button.addEventListener('click', () => {
    selected = button;
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    render();
  });
}

document.addEventListener('click', async event => {
  const button = event.target.closest('.command button');
  if (!button) return;
  const code = button.previousElementSibling;
  try {
    await navigator.clipboard.writeText(code.textContent);
    feedback.textContent = text('已复制到剪贴板', 'Copied to clipboard');
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    feedback.textContent = text('已选中，请手动复制', 'Selected. Copy manually.');
  }
  clearTimeout(timer);
  timer = setTimeout(() => { feedback.textContent = ''; }, 3000);
});

document.addEventListener('languagechange', render);
render();
try {
  const response = await fetch('./releases.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(String(response.status));
  products = normalize(await response.json());
} catch { products = null; }
render();
// The release request can finish after the browser’s initial fragment scroll.
if (location.hash) {
  const target = document.getElementById(location.hash.slice(1));
  if (catalog.contains(target)) target.scrollIntoView();
}
