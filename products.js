import { chinese } from './language.js';

const labels = { '可试用': 'Trial available', '预约演示': 'Book a demo', '内测中': 'Private beta', '即将发布': 'Coming soon', '已上线': 'Available', '规划中': 'Planned' };
const list = document.querySelector('#products');

function card(product) {
  const { status, url } = product;
  const { name, description } = chinese() ? product : product.en;
  const beta = status === '内测中';
  const article = document.createElement('article');
  const badge = document.createElement('span');
  badge.className = beta ? 'status beta' : 'status';
  badge.textContent = chinese() ? status : labels[status];
  const title = document.createElement('h2');
  title.textContent = name;
  const summary = document.createElement('p');
  summary.textContent = description;
  const contact = document.createElement('a');
  contact.className = 'btn';
  if (url) contact.textContent = chinese() ? '查看产品' : 'View product';
  else if (beta) contact.textContent = chinese() ? '申请内测' : 'Request access';
  else contact.textContent = chinese() ? '咨询产品' : 'Ask about this app';
  contact.href = url || 'mailto:hi@zeromax.cn?subject=' + encodeURIComponent(contact.textContent + ' · ' + name);
  article.append(badge, title, summary, contact);
  return article;
}

let products;
try {
  const response = await fetch('/products.json');
  if (!response.ok) throw new Error(response.statusText);
  products = await response.json();
} catch {
  products = null;
}

function render() {
  if (!products) {
    list.textContent = chinese() ? '产品列表加载失败，请刷新页面或通过邮件咨询。' : 'Unable to load products. Refresh or email us.';
  } else if (!products.length) {
    list.textContent = chinese() ? '暂无产品。' : 'No products yet.';
  } else {
    list.replaceChildren(...products.map(card));
  }
}
render();
document.addEventListener('languagechange', render);
