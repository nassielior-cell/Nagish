// SPDX-License-Identifier: MPL-2.0
let count = 0;
const byId = (id) => document.getElementById(id);
for (const id of ['add', 'sticky-add'])
  byId(id).addEventListener('click', () => {
    count++;
    byId('count').textContent = byId('cart-count').textContent = `Items: ${count}`;
  });
for (const id of ['cart-open', 'bottom-cart'])
  byId(id).addEventListener('click', () => byId('cart').showModal());
byId('cart-close').addEventListener('click', () => byId('cart').close());
byId('cookie-open').addEventListener('click', () => byId('cookies').showModal());
byId('cookie-close').addEventListener('click', () => byId('cookies').close());
byId('chat').addEventListener('click', () => (byId('chat').textContent = 'Chat opened'));
byId('home').addEventListener('click', () => window.scrollTo(0, 0));
byId('dynamic-open').addEventListener('click', () => {
  if (byId('help')) return;
  const button = document.createElement('button');
  button.id = 'help';
  button.className = 'help';
  button.textContent = 'Floating help';
  button.addEventListener('click', () => (button.textContent = 'Help opened'));
  document.body.append(button);
});
