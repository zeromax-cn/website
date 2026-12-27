// Keep the default text in HTML so the pages remain readable without JS.
const copy = new Map();
for (const node of document.querySelectorAll('[data-en], [data-zh]')) {
  copy.set(node, {
    en: node.dataset.en ?? node.textContent,
    zh: node.dataset.zh ?? node.textContent,
  });
}

const button = document.querySelector('#language');
const storageKey = 'zeromax.language';
const heading = document.querySelector('h1');
const description = document.querySelector('meta[name="description"]');
const originalDescription = description?.content;
export const chinese = () => document.documentElement.lang === 'zh-CN';

function apply(zh) {
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  for (const [node, text] of copy) node.textContent = zh ? text.zh : text.en;
  button.hidden = false;
  button.innerHTML = zh ? '<strong>中</strong> / EN' : '中 / <strong>EN</strong>';
  button.setAttribute('aria-label', zh ? 'Switch to English' : '切换到中文');

  if (document.querySelector('title[data-en]')) {
    description.content = document.querySelector('.intro').textContent;
  } else if (document.querySelector('.hero')) {
    document.title = zh ? 'ZeroMax — 本地优先的软件开发' : 'ZeroMax — Local-first Software';
    description.content = zh ? document.querySelector('.hero p').textContent : originalDescription;
    document.querySelector('.close').ariaLabel = zh ? '关闭' : 'Close';
    document.querySelector('textarea').placeholder = zh ? '你希望我们帮你解决什么问题？' : 'What would you like us to help with?';
  } else if (description && document.querySelector(".intro")) {
    document.title = heading.textContent + ' — ZeroMax';
    description.content = document.querySelector('.intro').textContent;
  } else {
    document.title = zh ? '404 · 页面未找到 — ZeroMax' : '404 · Page not found — ZeroMax';
  }
  document.dispatchEvent(new Event('languagechange'));
}

function restore() {
  let locale = navigator.language;
  try { locale = localStorage.getItem(storageKey) || locale; } catch { /* Storage disabled */ }
  apply(locale.startsWith('zh'));
}
restore();
window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
button.addEventListener('click', () => {
  apply(!chinese());
  try { localStorage.setItem(storageKey, document.documentElement.lang); } catch { /* Session only */ }
});
