import { MAX_LINES, MAX_QUANTITY, validateCustomer, validCartItem } from './validation.mjs';

const $ = selector => document.querySelector(selector);
const page = document.body.dataset.page;
const CART_KEY = 'krok-cart-v1';
const NOTICE_KEY = 'krok-privacy-v1';
const price = new Intl.NumberFormat('cs-CZ', {
  style: 'currency', currency: 'CZK', maximumFractionDigits: 0
}).format;
let cart = [];

function storage(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    return null;
  }
}

try {
  const saved = JSON.parse(storage(CART_KEY));
  if (Array.isArray(saved)) cart = saved.filter(validCartItem).slice(0, MAX_LINES);
} catch { /* Poškozený košík nahradí prázdný. */ }

function updateCart(save = false) {
  if (save) storage(CART_KEY, JSON.stringify(cart));
  $('#cart-count').textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
}

async function api(url, options) {
  const response = await fetch(url, options);
  const data = await response.json();
  if (response.ok) return data;
  const error = new Error(data.message || 'Požadavek se nepodařil.');
  error.fields = data.errors;
  throw error;
}

// Text z databáze vkládáme do šablony jako text.
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const link = product => `/produkt.html?id=${encodeURIComponent(product._id)}`;
const image = (product, loading = 'lazy') =>
  `<img src="${escape(product.image)}" alt="${escape(product.name + ', ' + product.color)}" loading="${loading}">`;

function focusMessage(element) {
  element.tabIndex = -1;
  element.focus();
}

async function loadProducts() {
  const products = await api(page === 'index' ? '/api/products?sort=popular' : '/api/products');
  $('#products').innerHTML = products.map(product => `
    <article class="product-card"><a href="${link(product)}">${image(product)}
      <div class="card-copy"><p class="category">${escape(product.category)}</p>
        <div class="card-title"><h3>${escape(product.name)}</h3><strong>${price(product.price)}</strong></div>
      </div>
    </a></article>`).join('') || 'Katalog je zatím prázdný.';
  if ($('#catalog-count')) $('#catalog-count').textContent = `Počet modelů: ${products.length}`;
}

async function loadProduct() {
  const id = new URLSearchParams(location.search).get('id');
  if (!id) throw new Error('Chybí označení produktu.');
  const product = await api(`/api/products/${encodeURIComponent(id)}`);
  const sizes = product.sizes.map(size =>
    `<label><input type="radio" name="size" value="${escape(size)}" required><span>${escape(size)}</span></label>`
  ).join('');
  document.title = `${product.name} | KROK`;
  $('#product').innerHTML = `
    <div class="detail">${image(product, 'eager')}<div>
      <p class="category">${escape(product.category)} · ${escape(product.color)}</p>
      <h1>${escape(product.name)}</h1><p class="price">${price(product.price)}</p>
      <p class="description">${escape(product.description)}</p>
      <form><fieldset class="sizes"><legend>Vyber velikost EU</legend>${sizes}</fieldset>
        <button class="button button-dark">Vložit do košíku</button>
        <p class="detail-feedback" role="status"></p>
      </form>
    </div></div>`;

  $('#product form').onsubmit = event => {
    event.preventDefault();
    const size = Number(new FormData(event.currentTarget).get('size'));
    const item = cart.find(item => item.productId === id && item.size === size);
    const feedback = $('.detail-feedback');
    if (item ? item.quantity >= MAX_QUANTITY : cart.length >= MAX_LINES) {
      feedback.textContent = 'Dosáhl jsi limitu košíku.';
      return;
    }
    if (item) item.quantity++;
    else cart.push({ productId: id, size, quantity: 1 });
    updateCart(true);
    feedback.textContent = 'Přidáno do košíku.';
  };
}

function cookies() {
  if (storage(NOTICE_KEY) === 'yes') return;
  const notice = $('#cookie');
  const button = $('#cookie-button');
  let clicks = 0;
  notice.hidden = false;
  button.onclick = () => {
    if (++clicks === 3) {
      storage(NOTICE_KEY, 'yes');
      notice.hidden = true;
      focusMessage($('#main'));
      return;
    }
    $('#crumb').hidden = false;
    button.classList.toggle('nudge-right', clicks === 1);
    button.classList.toggle('nudge-left', clicks === 2);
    $('#cookie-joke').textContent = clicks === 1 ? 'Ještě dvě kliknutí.' : 'Poslední kliknutí.';
    button.textContent = clicks === 1 ? 'Pokračovat' : 'Zavřít lištu';
  };
}

async function loadCart() {
  const message = $('#cart-message');
  if (!cart.length) {
    message.textContent = 'Košík je prázdný.';
    return;
  }
  const products = await api('/api/products');
  const layout = $('#cart-layout');
  const checkout = $('#checkout');
  const orderButton = $('#checkout-button');
  const form = $('#order-form');
  const submit = form.querySelector('button[type="submit"]');
  const notice = $('#form-message');
  let lastOrder, requestId;
  const productFor = item => products.find(product => product._id === item.productId);
  const available = item => productFor(item)?.sizes.includes(item.size);
  const cost = item => available(item) ? productFor(item).price * item.quantity : 0;

  function total() {
    $('#cart-total').textContent = price(cart.reduce((sum, item) => sum + cost(item), 0));
  }

  function render() {
    layout.hidden = cart.length === 0;
    orderButton.disabled = cart.some(item => !available(item));
    if (layout.hidden || orderButton.disabled) setCheckout(false);
    message.textContent = layout.hidden ? 'Košík je prázdný.' : '';
    if (orderButton.disabled) message.textContent = 'Před objednáním odeber nedostupné položky.';
    $('#cart-items').innerHTML = cart.map((item, index) => {
      const product = productFor(item);
      const name = escape(product?.name || 'Nedostupný model');
      const size = `EU ${item.size}`;
      const inStock = available(item);
      return `<article class="cart-row" data-index="${index}">
        ${product ? image(product) : '<div></div>'}
        <div><h3>${product ? `<a href="${link(product)}">${name}</a>` : name}</h3>
          <p>${size}${inStock ? '' : ' · nedostupné'}</p></div>
        <label>Množství <input type="number" min="1" max="${MAX_QUANTITY}" value="${item.quantity}"
          aria-label="Množství – ${name}, ${size}" ${inStock ? '' : 'disabled'}></label>
        <div><strong>${inStock ? price(cost(item)) : '—'}</strong><br>
          <button type="button" aria-label="Odebrat – ${name}, ${size}">Odebrat</button></div>
      </article>`;
    }).join('');
    total();
  }

  $('#cart-items').onchange = event => {
    const input = event.target;
    if (submit.disabled || !input.matches('input')) return;
    const row = input.closest('.cart-row');
    const item = cart[row.dataset.index];
    if (!available(item)) return;
    if (input.value && input.checkValidity()) item.quantity = input.valueAsNumber;
    input.value = item.quantity;
    row.querySelector('strong').textContent = price(cost(item));
    updateCart(true);
    total();
  };

  $('#cart-items').onclick = event => {
    const button = event.target.closest('button');
    if (submit.disabled || !button) return;
    cart.splice(Number(button.closest('.cart-row').dataset.index), 1);
    updateCart(true);
    render();
    if (cart.length && !orderButton.disabled) orderButton.focus();
    else focusMessage(message);
  };

  function showErrors(errors) {
    for (const label of form.querySelectorAll('[data-error]')) {
      const field = label.dataset.error;
      const input = form.elements[field];
      label.id = `error-${field}`;
      label.textContent = errors[field] || '';
      input.setAttribute('aria-describedby', label.id);
      input.setAttribute('aria-invalid', Boolean(errors[field]));
    }
    form.querySelector('[aria-invalid="true"]')?.focus();
  }

  function setCheckout(open) {
    checkout.hidden = !open;
    orderButton.setAttribute('aria-expanded', open);
    if (open) form.elements.firstName.focus();
  }
  orderButton.onclick = () => setCheckout(true);

  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled || !cart.length || orderButton.disabled) return;
    const { customer, errors } = validateCustomer(Object.fromEntries(new FormData(form)));
    showErrors(errors);
    if (Object.keys(errors).length) {
      notice.textContent = 'Zkontroluj označené údaje.';
      return;
    }

    const order = { customer, items: cart };
    const json = JSON.stringify(order);
    if (json !== lastOrder) {
      requestId = crypto.randomUUID();
      lastOrder = json;
    }
    submit.disabled = layout.inert = true;
    notice.textContent = 'Ukládám objednávku…';
    try {
      const result = await api('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...order, requestId })
      });
      cart = [];
      updateCart(true);
      form.reset();
      render();
      notice.textContent = message.textContent = '';
      const success = $('#order-success');
      success.innerHTML = `<h2>Objednávka přijata</h2><p>Celkem ${price(result.total)}.</p>
        <p>Číslo objednávky: ${escape(result.orderId)}</p>`;
      success.hidden = false;
      focusMessage(success);
    } catch (error) {
      if (error.fields) showErrors(error.fields);
      notice.textContent = error.message || 'Objednávku se nepodařilo odeslat.';
    } finally {
      submit.disabled = layout.inert = false;
    }
  };
  render();
}

updateCart();
cookies();
if (page === 'index' || page === 'nabidka') {
  loadProducts().catch(() => { $('#products').textContent = 'Produkty se nepodařilo načíst.'; });
} else if (page === 'produkt') {
  loadProduct().catch(error => { $('#product').textContent = error.message; });
} else if (page === 'kosik') {
  loadCart().catch(() => { $('#cart-message').textContent = 'Košík se nepodařilo načíst.'; });
}