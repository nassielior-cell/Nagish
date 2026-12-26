// SPDX-License-Identifier: MPL-2.0
const byId = (id) => document.getElementById(id);
let items = 0;
function add() {
  items++;
  byId('items').textContent = byId('cart-count').textContent = `Items: ${items}`;
}
byId('add').addEventListener('click', add);
byId('quick-add').addEventListener('click', add);
for (const [button, dialog] of [
  ['quick-open', 'quick'],
  ['cart-open', 'cart'],
  ['cookies-open', 'cookies'],
])
  byId(button).addEventListener('click', () => byId(dialog).showModal());
for (const button of document.querySelectorAll('[data-close]'))
  button.addEventListener('click', () => button.closest('dialog').close());
byId('bundle-open').addEventListener('click', () => {
  const open = byId('bundle').hidden;
  byId('bundle').hidden = !open;
  byId('bundle-open').setAttribute('aria-expanded', String(open));
});
function price() {
  byId('price').textContent =
    `Price: ${40 + (document.querySelector('[name="finish"]:checked').value === 'glazed' ? 8 : 0) + (byId('bundle-choice').checked ? 12 : 0) + (byId('size').value === 'Large' ? 10 : 0)}`;
}
for (const input of document.querySelectorAll('input,select'))
  input.addEventListener('change', price);
const colors = [...document.querySelectorAll('[role="radio"]')];
function choose(button) {
  for (const color of colors) {
    color.setAttribute('aria-checked', String(color === button));
    color.tabIndex = color === button ? 0 : -1;
  }
}
for (const [index, button] of colors.entries()) {
  button.addEventListener('click', () => choose(button));
  button.addEventListener('keydown', (event) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const next = colors[(index + 1) % colors.length];
      choose(next);
      next.focus();
    }
  });
}
byId('gallery-next').addEventListener('click', () => {
  byId('gallery').src = '/lab/media-outline.svg';
  byId('gallery').alt = 'Outline illustration of a vase';
});
byId('filter').addEventListener('input', (event) => {
  byId('cards').hidden = !'Branch vase'.toLowerCase().includes(event.target.value.toLowerCase());
});
byId('language').addEventListener('click', () => {
  const hebrew = document.documentElement.lang !== 'he';
  document.documentElement.lang = hebrew ? 'he' : 'en';
  document.documentElement.dir = hebrew ? 'rtl' : 'ltr';
});
byId('contact').addEventListener('submit', (event) => {
  event.preventDefault();
  byId('form-result').textContent = 'Local validation passed';
});
byId('insert').addEventListener('click', () => {
  const p = document.createElement('p');
  p.textContent = 'A dynamically rendered item';
  byId('dynamic').append(p);
});
byId('chat').addEventListener('click', () => {
  byId('chat').textContent = 'Local chat opened';
});
