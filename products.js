const list = document.querySelector('#products');

function card({ name, description, status }) {
  const beta = status === '内测中';
  const article = document.createElement('article');
  const badge = document.createElement('span');
  badge.className = beta ? 'status beta' : 'status';
  badge.textContent = status;
  const title = document.createElement('h2');
  title.textContent = name;
  const summary = document.createElement('p');
  summary.textContent = description;
  const contact = document.createElement('a');
  contact.className = 'btn';
  contact.textContent = beta ? '申请内测' : '咨询发布计划';
  contact.href = 'mailto:hi@zeromax.cn?subject=' + encodeURIComponent(contact.textContent + ' · ' + name);
  article.append(badge, title, summary, contact);
  return article;
}

try {
  const response = await fetch('/products.json');
  if (!response.ok) throw new Error(response.statusText);
  const products = await response.json();
  list.replaceChildren(...products.map(card));
  if (!products.length) list.textContent = '暂无产品。';
} catch {
  list.textContent = '产品列表加载失败，请刷新页面或通过邮件咨询。';
}
