// Use the same origin when Express serves the UI, or the API port during Vite development.
const TOKEN = 'framefit_token';
const API_BASE = (
  window.FRAMEFIT_API_URL || (
    window.location.protocol === 'file:' ? 'http://localhost:5000/api'
      : window.location.port && window.location.port !== '5000'
        ? `${window.location.protocol}//${window.location.hostname}:5000/api`
        : '/api'
  )
).replace(/\/$/, '');
const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);

async function api(path, options = {}) {
  const token = localStorage.getItem(TOKEN);
  let res;
  try {
    res = await fetch(API_BASE + path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
      body: options.body && JSON.stringify(options.body),
    });
  } catch {
    throw new Error('Cannot reach the FrameFit API. Check that the server is running on port 5000.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.message || 'Request failed'), { status: res.status });
  return json.data;
}

const toProduct = (f) => ({
  id: (f.code || f._id).toLowerCase(), dbId: f._id, code: esc(f.code), series: esc(f.series),
  name: esc(f.name), price: f.price, category: esc(f.category || f.type), style: f.style || 'rimless',
  description: esc(f.description), sizes: f.sizes?.length ? f.sizes.map(esc) : ['M'],
  colors: f.colours.map((c, i) => ({ name: esc(c.name), hex: c.hex, lens: f.lensTints[i % f.lensTints.length].hex + '40' })),
  material: esc(f.materialInfo), lensInfo: esc(f.lensInfo), measurements: esc(f.measurements),
  fitGuide: esc(f.fitGuide), modelUrl: esc(f.modelUrl), stock: f.stock ?? 10,
});

async function syncAccount() {
  if (!localStorage.getItem(TOKEN)) { state.user = null; return; }
  try {
    const me = await api('/auth/me');
    state.user = { email: esc(me.email) };
    const favs = await api('/favourites');
    state.favorites = state.products.filter((p) => favs.some((f) => f.frameId === p.dbId)).map((p) => p.id);
  } catch (e) {
    if (e.status === 401) { localStorage.removeItem(TOKEN); state.user = null; }
  }
}

async function handleLoginSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;
  const signup = state.loginMode === 'signup';
  try {
    const data = await api(signup ? '/auth/register' : '/auth/login', {
      method: 'POST', body: { email, password, ...(signup && { name: email.split('@')[0] }) },
    });
    localStorage.setItem(TOKEN, data.token);
    await syncAccount();
    saveState();
    navigateTo('home');
    showToast('Welcome to FrameFit.');
  } catch (e) { showToast(e.message); }
}

function signOut() {
  localStorage.removeItem(TOKEN);
  state.user = null;
  state.favorites = [];
  saveState();
  navigateTo('home');
  showToast('You have signed out.');
}

const localToggleFavorite = toggleFavorite;
toggleFavorite = function (productId) {
  localToggleFavorite(productId);
  const p = state.products.find((x) => x.id === productId);
  if (p?.dbId && localStorage.getItem(TOKEN)) {
    api('/favourites/' + p.dbId, { method: state.favorites.includes(productId) ? 'POST' : 'DELETE' })
      .catch((e) => showToast(e.message));
  }
};

async function completeCheckout(e) {
  e.preventDefault();
  const value = (id) => document.getElementById(id).value.trim();
  try {
    if (state.cart.some((i) => !state.products.find((p) => p.id === i.id)?.dbId)) {
      throw new Error('Products are not loaded from the server. Refresh the page and try again.');
    }
    const order = await api('/orders', {
      method: 'POST',
      body: {
        customer: value('co-name'), email: value('co-email'), city: value('co-city'), address: value('co-address'),
        items: state.cart.map((i) => ({
          frameId: state.products.find((p) => p.id === i.id)?.dbId, size: i.size, color: i.color, qty: i.qty,
        })),
      },
    });
    const items = state.cart.map((i) => ({ ...i }));
    const details = { name: value('co-name'), email: value('co-email'), city: value('co-city'), address: value('co-address') };
    state.cart = [];
    saveState();
    updateHeaderBadges();
    showOrderDetails(order, details, items);
    await loadProducts();
    renderApp();
    showToast(`Order ${order.number} confirmed. Total ${formatPrice(order.total)}.`);
  } catch (err) { showToast(err.message); }
}

function showOrderDetails(order, details, items) {
  document.getElementById('cart-drawer-title').textContent = 'Order Confirmed';
  document.getElementById('cart-drawer-body').innerHTML = `
    <div class="space-y-4 text-sm">
      <div class="border hairline p-4 bg-slate-50">
        <p class="text-xs text-slate-500">Order number</p>
        <p class="font-bold text-navy">${esc(order.number)}</p>
      </div>
      <div class="border hairline p-4">
        <p class="font-bold text-navy mb-1">Shipping details</p>
        <p>${esc(details.name)}</p>
        <p>${esc(details.email)}</p>
        <p>${esc(details.address)}, ${esc(details.city)}</p>
      </div>
      <div class="border hairline p-4 space-y-2">
        <p class="font-bold text-navy">Items</p>
        ${items.map((i) => `
          <div class="flex justify-between gap-3">
            <span>${i.qty} × ${i.name} (${esc(i.size)}, ${i.color})</span>
            <span>${formatPrice(i.price * i.qty)}</span>
          </div>`).join('')}
        <div class="flex justify-between font-bold text-navy border-t hairline pt-2">
          <span>Total</span><span>${formatPrice(order.total)}</span>
        </div>
      </div>
    </div>`;
  document.getElementById('cart-drawer-footer').innerHTML =
    '<button onclick="closeAllDrawers()" class="w-full py-3 bg-navy text-white text-xs font-semibold uppercase">Continue Shopping</button>';
}

async function handleNewsletterSubmit(e) {
  e.preventDefault();
  const form = e.target;
  try {
    await api('/subscribers', { method: 'POST', body: { email: document.getElementById('newsletter-email').value } });
    form.reset();
    showToast('You are on the FrameFit list. Thank you!');
  } catch (err) { showToast(err.message); }
}

async function handleContactSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const value = (name) => form.elements.namedItem(name).value.trim();
  try {
    await api('/messages', {
      method: 'POST',
      body: { name: value('name'), email: value('email'), message: value('message') },
    });
    form.reset();
    showToast('Message sent! Our styling team will reply shortly.');
  } catch (err) { showToast(err.message); }
}

// Paint the selected frame colour onto the 3D model.
document.addEventListener('load', (e) => {
  const el = e.target;
  if (el.tagName !== 'MODEL-VIEWER' || !el.dataset.color) return;
  el.model?.materials.find((m) => m.name === 'frame')?.pbrMetallicRoughness.setBaseColorFactor(el.dataset.color);
}, true);

// ---------- STOCK ----------
const findProduct = (id) => state.products.find((p) => p.id === id);
const stockOf = (id) => findProduct(id)?.stock ?? Infinity;
const inCart = (id) => state.cart.filter((i) => i.id === id).reduce((n, i) => n + i.qty, 0);

function canAdd(id) {
  if (stockOf(id) <= 0) { showToast('Sorry, this frame is out of stock.'); return false; }
  if (inCart(id) >= stockOf(id)) { showToast(`Only ${stockOf(id)} available in stock.`); return false; }
  return true;
}

const baseAddToCart = addToCart;
addToCart = (id, size, color) => { if (canAdd(id)) baseAddToCart(id, size, color); };

const baseUpdateCartQty = updateCartQty;
updateCartQty = (index, delta) => {
  if (delta > 0 && !canAdd(state.cart[index].id)) return;
  baseUpdateCartQty(index, delta);
};

function markOutOfStock() {
  document.querySelectorAll('button[onclick^="addToCart("], button[onclick^="buyNow("]').forEach((btn) => {
    const id = btn.getAttribute('onclick').split("'")[1];
    if (stockOf(id) > 0) return;
    btn.disabled = true;
    btn.textContent = 'Out of Stock';
    btn.style.cssText = 'opacity:.5;cursor:not-allowed;color:#b91c1c;background:#fff';
  });
}

const baseFavoritesDrawer = renderFavoritesDrawer;
renderFavoritesDrawer = () => { baseFavoritesDrawer(); markOutOfStock(); };

// ---------- REVIEWS ----------
async function loadReviews() {
  const product = findProduct(state.selectedProductId);
  const view = document.querySelector('#app-root > div');
  if (!product?.dbId || !view) return;
  const box = document.createElement('section');
  box.className = 'max-w-3xl mx-auto px-6 sm:px-10 py-10 border-t hairline';
  view.appendChild(box);
  let reviews;
  try { reviews = await api(`/frames/${product.dbId}/reviews`); }
  catch (e) { box.textContent = 'Reviews could not be loaded: ' + e.message; return; }
  const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  const average = reviews.length ? (reviews.reduce((t, r) => t + r.rating, 0) / reviews.length).toFixed(1) : null;
  box.innerHTML = `
    <h2 class="text-xl font-semibold text-navy">Customer Reviews ${average ? `(${average} ★, ${reviews.length})` : ''}</h2>
    <div class="space-y-3 my-4">${reviews.map((r) => `
      <div class="border hairline p-4">
        <p class="text-sm font-bold text-navy">${esc(r.name)} <span class="text-amber-500">${stars(r.rating)}</span></p>
        <p class="text-sm text-slate-600 mt-1">${esc(r.comment)}</p>
      </div>`).join('') || '<p class="text-sm text-slate-500">No reviews yet.</p>'}</div>
    ${localStorage.getItem(TOKEN) ? `
      <form onsubmit="submitReview(event, '${product.dbId}')" class="space-y-3">
        <select name="rating" class="border hairline px-3 py-2 text-sm">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${stars(n)}</option>`).join('')}</select>
        <textarea name="comment" required maxlength="1000" rows="3" placeholder="Write your review" class="w-full border hairline px-3 py-2 text-sm"></textarea>
        <button type="submit" class="px-5 py-3 bg-navy text-white text-xs font-bold uppercase">Submit Review</button>
      </form>` : `<button onclick="navigateTo('login')" class="text-sm text-navy underline">Sign in to write a review</button>`}`;
}

async function submitReview(event, frameId) {
  event.preventDefault();
  const form = event.target;
  try {
    await api(`/frames/${frameId}/reviews`, {
      method: 'POST', body: { rating: Number(form.elements.rating.value), comment: form.elements.comment.value },
    });
    showToast('Thank you for your review!');
    renderApp();
  } catch (e) { showToast(e.message); }
}

// ---------- PAGE RENDER: hide navbar on login, stock labels, reviews ----------
const baseRenderApp = renderApp;
renderApp = () => {
  baseRenderApp();
  const onLogin = state.view === 'login';
  document.querySelector('header').classList.toggle('hidden', onLogin);
  if (onLogin) {
    document.querySelector('#app-root > section')?.classList.replace('min-h-[calc(100vh-64px)]', 'min-h-screen');
    const password = document.getElementById('login-password');
    if (password) {
      // Sign in accepts existing passwords of any length; sign up needs 8+.
      if (state.loginMode !== 'signup') password.removeAttribute('minlength');
      password.placeholder = state.loginMode === 'signup' ? 'At least 8 characters' : 'Your password';
    }
  }
  markOutOfStock();
  if (state.view === 'product') loadReviews();
};

// ---------- TRY-ON: only the chosen frame, or all from general buttons ----------
let tryOnSingle = false;
const baseOpenTryOn = openTryOnModal;
openTryOnModal = (productId) => {
  const onclick = window.event?.target.closest?.('button')?.getAttribute('onclick') || '';
  // Chosen product: product page, product card, or a favourite item.
  tryOnSingle = state.view === 'product' || /stopPropagation|closeAllDrawers\(\); openTryOnModal\('/.test(onclick);
  baseOpenTryOn(productId);
};

const baseRenderTryOn = renderTryOnUI;
renderTryOnUI = () => {
  baseRenderTryOn();
  document.querySelectorAll('#tryon-product-list > button').forEach((btn) => {
    const id = btn.getAttribute('onclick').split("'")[1];
    const label = btn.querySelector('p');
    if (!label.textContent.trim()) label.innerHTML = findProduct(id)?.name || '';
    btn.style.display = tryOnSingle && id !== tryOnState.productId ? 'none' : '';
  });
};

async function loadProducts() {
  const frames = await api('/frames');
  if (!frames.length) { showToast('No products in the database. Run the seed command.'); return; }
  state.products = frames.map(toProduct);
  state.cart = state.cart.filter((i) => findProduct(i.id));
  if (!findProduct(state.selectedProductId)) state.selectedProductId = state.products[0].id;
}

(async () => {
  try {
    await loadProducts();
    await syncAccount();
    updateHeaderBadges();
  } catch (e) { showToast(e.message); }
  renderApp();
})();
