// SPDX-License-Identifier: MPL-2.0
const count = document.querySelector('[data-count]');
let cart = 0;
document.querySelector('[data-cart]')?.addEventListener('click', () => {
  cart++;
  count.textContent = `Cart: ${cart}`;
});
document.querySelector('[data-add]')?.addEventListener('click', () => {
  const article = document.createElement('article');
  article.className = 'card';
  const title = document.createElement('h2');
  title.textContent = 'Added after load';
  const p = document.createElement('p');
  p.textContent = 'New content inherits the selected display preferences.';
  article.append(title, p);
  document.querySelector('[data-dynamic]').append(article);
});
const modal = document.querySelector('dialog');
document.querySelector('[data-modal]')?.addEventListener('click', () => modal.showModal());
document.querySelector('[data-close]')?.addEventListener('click', () => modal.close());
document.querySelector('[data-dropdown]')?.addEventListener('click', (event) => {
  const menu = document.querySelector('[data-menu]');
  menu.hidden = !menu.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!menu.hidden));
});
