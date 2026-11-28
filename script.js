/* ===== ELAN storefront — reads everything from the admin dashboard API ===== */
'use strict';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('en-US');
const CART_KEY = 'elan_shop_cart_v1';

const state = { data: null, cart: [], filter: 'all', cur: 'EGP', customer: null };

const money = (n) => nf.format(n || 0) + ' ' + state.cur;
const products = () => (state.data ? state.data.products : []);
const cats = () => (state.data ? state.data.categories : []);
const byId = (id) => products().find((p) => p.id === id);
const catLabel = (c) => c.nameEn || c.name || c.id;
const imgOf = (p, i) => (p.images && p.images[i || 0]) || '';
const unitPrice = (p) => (p.salePrice != null ? p.salePrice : p.price);
const stockAt = (p, size, color) => {
  const v = p.variants.find((x) => x.size === size && x.color === color);
  return v ? v.stock : 0;
};
const sizeName = (id) => {
  const s = (state.data.sizes || []).find((x) => x.id === id);
  return s ? s.name : id;
};
const colorName = (p, id) => {
  const c = (p.colors || []).find((x) => x.id === id);
  return c ? c.name : id;
};
const colorHex = (p, id) => {
  const c = (p.colors || []).find((x) => x.id === id);
  return c ? c.hex : '#999';
};

function toast(msg, kind) {
  const t = document.createElement('div');
  t.className = 'toast ' + (kind || '');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, kind === 'err' ? 5200 : 3000);
}

async function api(path, opts) {
  const r = await fetch('/api' + path, Object.assign({ credentials: 'same-origin', headers: { 'X-Requested-With': 'mg' } }, opts || {}));
  let j = {};
  try { j = await r.json(); } catch (e) {}
  if (!r.ok) { const e = new Error(j.error || 'Something went wrong'); e.fields = j.fields || {}; throw e; }
  return j;
}

/* ---------------- content ---------------- */
function paintContent() {
  const s = state.data.settings, c = state.data.content || {};
  const brand = s.nameEn || s.name || 'ELAN';
  document.title = brand + ' · Menswear';
  $('#logo').textContent = brand;
  $('.footer .logo').textContent = brand;

  const ann = $('#announce');
  if (s.announcement) { ann.textContent = s.announcement; ann.hidden = false; } else { ann.hidden = true; }

  if (c.heroImage) $('#hero').style.backgroundImage = "url('" + c.heroImage + "')";
  if (c.heroKicker) $('#heroKicker').textContent = c.heroKicker;
  if (c.heroTitle) $('#heroTitle').textContent = c.heroTitle;
  const hs = $('#heroSub');
  if (c.heroSub) { hs.textContent = c.heroSub; hs.hidden = false; }
  if (c.collectionsTitle) $('#collectionsTitle').textContent = c.collectionsTitle;
  if (c.bestTitle) $('#bestTitle').textContent = c.bestTitle;
  if (c.aboutTitle) $('#aboutTitle').textContent = c.aboutTitle;
  if (c.aboutText) $('#aboutText').textContent = c.aboutText;
  const pr = $('#promise');
  if (c.promiseTitle || c.promiseText) { pr.innerHTML = '<b>' + esc(c.promiseTitle || '') + '</b> ' + esc(c.promiseText || ''); pr.hidden = false; }
  if (c.metaDescription) { const m = document.querySelector('meta[name=description]'); if (m) m.content = c.metaDescription; }
  $('#footNote').textContent = c.footerNote || ('© ' + new Date().getFullYear() + ' ' + brand + '. All rights reserved.');

  const wa = (s.whatsapp || '').replace(/\D/g, '');
  if (wa) { const a = $('#waLink'); a.hidden = false; a.href = 'https://wa.me/' + wa; }
  for (const key of ['instagram', 'facebook', 'tiktok']) {
    const a = $('#social [data-s="' + key + '"]');
    if (s[key]) { a.hidden = false; a.href = s[key]; }
  }
}

/* ---------------- catalog ---------------- */
function paintCollections() {
  const cs = cats();
  const n = cs.length <= 4 ? Math.max(cs.length, 1) : (cs.length <= 6 ? 3 : 4);
  $('#cols').style.setProperty('--n', n);
  $('#cols').innerHTML = cs.map((c, i) => {
    const first = products().find((p) => p.cat === c.id && imgOf(p));
    const fallback = 'assets/shirt.svg';
    const img = c.image || (first ? imgOf(first) : fallback);
    return '<a href="#products" class="col" data-filter="' + esc(c.id) + '"><img src="' + esc(img) + '" alt=""><span>' + esc(catLabel(c)) + '</span></a>';
  }).join('');
  $$('#cols .col').forEach((el) => el.addEventListener('click', () => setFilter(el.dataset.filter)));
}

function paintFilters() {
  $('#filters').innerHTML = '<button data-filter="all">All</button>' +
    cats().map((c) => '<button data-filter="' + esc(c.id) + '">' + esc(catLabel(c)) + '</button>').join('');
  $$('#filters button').forEach((b) => b.addEventListener('click', () => setFilter(b.dataset.filter)));
}

function paintGrid() {
  const list = products().filter((p) => state.filter === 'all' || p.cat === state.filter);
  $('#gridEmpty').hidden = list.length > 0;
  $('#grid').innerHTML = list.map((p) => {
    const out = !p.stock;
    const sale = p.salePrice != null && p.price != null && p.salePrice < p.price;
    return '<article class="card" data-pid="' + esc(p.id) + '">' +
      (out ? '<span class="badge out">Sold out</span>' : sale ? '<span class="badge">Sale</span>' : '') +
      '<img src="' + esc(imgOf(p)) + '" alt="' + esc(p.name) + '" loading="lazy">' +
      '<h3 dir="auto">' + esc(p.name) + '</h3>' +
      '<div class="price">' + (sale ? '<s>' + money(p.price) + '</s>' : '') + money(unitPrice(p)) + '</div>' +
      (p.colors && p.colors.length > 1 ? '<div class="dots">' + p.colors.map((c) => '<i style="background:' + esc(c.hex) + '"></i>').join('') + '</div>' : '') +
      '<button class="add" ' + (out ? 'disabled' : '') + '>' + (out ? 'Sold out' : 'Add to cart') + '</button>' +
      '</article>';
  }).join('');
  $$('#grid .card').forEach((card) => {
    const p = byId(card.dataset.pid);
    card.querySelector('img').addEventListener('click', () => openProduct(p));
    card.querySelector('h3').addEventListener('click', () => openProduct(p));
    const btn = card.querySelector('.add');
    if (btn && !btn.disabled) btn.addEventListener('click', (e) => { e.stopPropagation(); openProduct(p); });
  });
}

function setFilter(f) {
  state.filter = f;
  $$('#filters button').forEach((b) => b.classList.toggle('active', b.dataset.filter === f));
  paintGrid();
}

/* ---------------- modal ---------------- */
function openModal(html) {
  $('#modalBox').innerHTML = html;
  $('#modal').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#modalBox').scrollTop = 0;
  const x = $('#modalBox .modal-close');
  if (x) x.onclick = closeModal;
}
function closeModal() {
  $('#modal').hidden = true;
  $('#modalBox').innerHTML = '';
  document.body.style.overflow = '';
}
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeModal(); $('#drawer').classList.remove('open'); } });

function openProduct(p) {
  const sizes = p.sizes.filter((s) => p.colors.some((c) => stockAt(p, s, c.id) > 0));
  const pick = { size: sizes[0] || '', color: (p.colors[0] || {}).id || '', qty: 1 };
  const sale = p.salePrice != null && p.price != null && p.salePrice < p.price;
  const html = '<button class="modal-close" aria-label="Close">✕</button>' +
    '<div class="pdp"><div class="ph"><img src="' + esc(imgOf(p)) + '" alt="' + esc(p.name) + '"></div>' +
    '<div class="info"><p class="eyebrow">' + esc(catLabel(cats().find((c) => c.id === p.cat) || {})) + '</p>' +
    '<h2 dir="auto">' + esc(p.name) + '</h2>' +
    '<div class="price">' + (sale ? '<s>' + money(p.price) + '</s> ' : '') + '<b>' + money(unitPrice(p)) + '</b></div>' +
    (p.desc ? '<p class="desc" dir="auto">' + esc(p.desc) + '</p>' : '') +
    (sizes.length ? '<div><p class="lbl">Size</p><div class="opts" id="pSizes">' + sizes.map((s) => '<button class="opt' + (s === pick.size ? ' on' : '') + '" data-s="' + esc(s) + '">' + esc(sizeName(s)) + '</button>').join('') + '</div></div>' : '<p class="desc">Sold out</p>') +
    (p.colors.length ? '<div><p class="lbl">Colour</p><div class="opts" id="pColors">' + p.colors.map((c) => '<button class="swatch' + (c.id === pick.color ? ' on' : '') + '" title="' + esc(c.name) + '" data-c="' + esc(c.id) + '" style="background:' + esc(c.hex) + '"></button>').join('') + '</div></div>' : '') +
    '<div class="row"><div class="qty" id="pQty"><button data-q="-1">−</button><span>1</span><button data-q="1">+</button></div>' +
    '<button class="btn" id="pAdd"' + (sizes.length ? '' : ' disabled') + '>Add to cart</button></div>' +
    (p.details ? '<p class="details">' + esc(p.details) + '</p>' : '') +
    '</div></div>';
  openModal(html);

  const maxQty = () => stockAt(p, pick.size, pick.color);
  const refresh = () => {
    const m = maxQty();
    if (pick.qty > m) pick.qty = Math.max(1, m);
    $('#pQty span').textContent = pick.qty;
    const add = $('#pAdd');
    add.disabled = m < 1;
    add.textContent = m < 1 ? 'Out of stock' : 'Add to cart';
  };
  $$('#pSizes .opt').forEach((b) => b.onclick = () => {
    pick.size = b.dataset.s;
    $$('#pSizes .opt').forEach((x) => x.classList.toggle('on', x === b));
    refresh();
  });
  $$('#pColors .swatch').forEach((b) => b.onclick = () => {
    pick.color = b.dataset.c;
    $$('#pColors .swatch').forEach((x) => x.classList.toggle('on', x === b));
    refresh();
  });
  $$('#pQty button').forEach((b) => b.onclick = () => {
    const next = pick.qty + Number(b.dataset.q);
    if (next >= 1 && next <= Math.min(20, maxQty())) pick.qty = next;
    refresh();
  });
  $('#pAdd').onclick = () => {
    addToCart(p, pick.size, pick.color, pick.qty);
    closeModal();
    $('#drawer').classList.add('open');
  };
  refresh();
}

/* ---------------- cart ---------------- */
function loadCart() {
  try { state.cart = JSON.parse(localStorage.getItem(CART_KEY) || '[]') || []; } catch (e) { state.cart = []; }
  state.cart = state.cart.filter((l) => byId(l.pid));
}
function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch (e) {} }

function addToCart(p, size, color, qty) {
  const line = state.cart.find((l) => l.pid === p.id && l.size === size && l.color === color);
  const have = line ? line.qty : 0;
  const room = stockAt(p, size, color) - have;
  if (room < 1) { toast('No more stock for this size and colour', 'err'); return; }
  const add = Math.min(qty, room);
  if (line) line.qty += add; else state.cart.push({ pid: p.id, size, color, qty: add });
  saveCart(); paintCart(); toast(p.name + ' added to cart');
}

function cartTotals() {
  const s = state.data.settings;
  let sub = 0, count = 0;
  for (const l of state.cart) { const p = byId(l.pid); if (!p) continue; sub += unitPrice(p) * l.qty; count += l.qty; }
  const ship = s.freeShippingFrom && sub >= s.freeShippingFrom ? 0 : (s.shippingFee || 0);
  return { sub, ship, total: sub + ship, count };
}

function paintCart() {
  const t = cartTotals();
  $('#cartCount').textContent = t.count;
  $('#cartItems').innerHTML = state.cart.length ? state.cart.map((l, k) => {
    const p = byId(l.pid);
    return '<div class="item"><img src="' + esc(imgOf(p)) + '" alt="">' +
      '<div class="in"><strong dir="auto">' + esc(p.name) + '</strong>' +
      '<small>' + esc(sizeName(l.size)) + ' · ' + esc(colorName(p, l.color)) + '</small>' +
      '<small>' + money(unitPrice(p)) + '</small>' +
      '<div class="qty" data-k="' + k + '"><button data-q="-1">−</button><span>' + l.qty + '</span><button data-q="1">+</button></div></div>' +
      '<button data-rm="' + k + '">Remove</button></div>';
  }).join('') : '<p class="empty">Your cart is empty.</p>';

  const s = state.data.settings;
  $('#drawerSum').innerHTML = state.cart.length ?
    '<div><span>Subtotal</span><span>' + money(t.sub) + '</span></div>' +
    '<div><span>Shipping</span><span>' + (t.ship ? money(t.ship) : 'Free') + '</span></div>' +
    (s.freeShippingFrom && t.sub < s.freeShippingFrom ? '<div><span>Free delivery over</span><span>' + money(s.freeShippingFrom) + '</span></div>' : '')
    : '';
  $('#cartTotal').textContent = money(t.total);
  $('#checkoutBtn').disabled = !state.cart.length;

  $$('#cartItems .qty button').forEach((b) => b.onclick = () => {
    const k = Number(b.closest('.qty').dataset.k), l = state.cart[k], p = byId(l.pid);
    const next = l.qty + Number(b.dataset.q);
    if (next < 1) { state.cart.splice(k, 1); }
    else if (next > stockAt(p, l.size, l.color)) { toast('Only ' + stockAt(p, l.size, l.color) + ' left in this size', 'err'); return; }
    else l.qty = next;
    saveCart(); paintCart();
  });
  $$('#cartItems [data-rm]').forEach((b) => b.onclick = () => {
    state.cart.splice(Number(b.dataset.rm), 1); saveCart(); paintCart();
  });
}

/* ---------------- checkout ---------------- */
function openCheckout() {
  if (!state.cart.length) return;
  const t = cartTotals();
  const s = state.data.settings;
  openModal('<button class="modal-close" aria-label="Close">✕</button>' +
    '<form class="co" id="coForm" novalidate>' +
    '<h2>Checkout</h2><p class="hint">Cash on delivery. We will call you to confirm the order and the delivery time.</p>' +
    '<div class="fld"><label>Full name</label><input name="name" maxlength="60" required><span class="er"></span></div>' +
    '<div class="two"><div class="fld"><label>Mobile</label><input name="phone" inputmode="tel" maxlength="20" required><span class="er"></span></div>' +
    '<div class="fld"><label>City</label><input name="city" maxlength="60" required><span class="er"></span></div></div>' +
    '<div class="fld"><label>Address</label><textarea name="address" rows="2" maxlength="250" required></textarea><span class="er"></span></div>' +
    '<div class="fld"><label>Notes (optional)</label><textarea name="note" rows="2" maxlength="300"></textarea><span class="er"></span></div>' +
    '<div class="sum"><div><span>Subtotal</span><span>' + money(t.sub) + '</span></div>' +
    '<div><span>Shipping</span><span>' + (t.ship ? money(t.ship) : 'Free') + '</span></div>' +
    '<div class="tot"><span>Total</span><span>' + money(t.total) + '</span></div></div>' +
    '<button class="btn" type="submit" id="coSubmit">Place order — ' + money(t.total) + '</button>' +
    '</form>');

  const form = $('#coForm');
  if (state.customer) { const cu = state.customer; for (const k of ['name', 'phone', 'city', 'address']) { const el = form.querySelector('[name=' + k + ']'); if (el && cu[k]) el.value = cu[k]; } }
  form.onsubmit = async (e) => {
    e.preventDefault();
    $$('.fld', form).forEach((d) => { d.classList.remove('bad'); const er = $('.er', d); if (er) er.textContent = ''; });
    const f = new FormData(form);
    const v = Object.fromEntries(f.entries());
    let bad = false;
    const need = { name: 'Please enter your name', phone: 'Please enter your mobile', city: 'Please enter your city', address: 'Please enter your address' };
    for (const k of Object.keys(need)) {
      if (!String(v[k] || '').trim()) { const d = form.querySelector('[name=' + k + ']').closest('.fld'); d.classList.add('bad'); $('.er', d).textContent = need[k]; bad = true; }
    }
    if (bad) return;
    const btn = $('#coSubmit'); btn.disabled = true; btn.textContent = 'Sending order...';
    try {
      const r = await api('/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'mg' },
        body: JSON.stringify({
          name: v.name, phone: v.phone, city: v.city, address: v.address, note: v.note,
          items: state.cart.map((l) => ({ pid: l.pid, size: l.size, color: l.color, qty: l.qty })),
        }),
      });
      state.cart = []; saveCart(); paintCart();
      $('#drawer').classList.remove('open');
      const wa = (s.whatsapp || '').replace(/\D/g, '');
      openModal('<button class="modal-close" aria-label="Close">✕</button><div class="done"><div class="tick">✓</div>' +
        '<h2>Order received</h2><p>We will call you on ' + esc(v.phone) + ' to confirm the order and the delivery time.</p>' +
        '<div class="num">Order number <b>#' + esc(r.number) + '</b></div>' +
        (wa ? '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + wa + '?text=' + encodeURIComponent('Order #' + r.number) + '">Follow on WhatsApp</a>' : '') +
        '<button class="btn" id="doneClose" style="background:none;color:var(--ink);border:1px solid var(--ink)">Continue shopping</button></div>');
      const dc = $('#doneClose'); if (dc) dc.onclick = closeModal;
      loadPublic();
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Place order — ' + money(t.total);
      if (err.fields) {
        for (const [k, msg] of Object.entries(err.fields)) {
          const el = form.querySelector('[name=' + k + ']');
          if (el) { const d = el.closest('.fld'); d.classList.add('bad'); const er = $('.er', d); if (er) er.textContent = msg; }
        }
      }
      toast(err.message || 'Could not send the order', 'err');
    }
  };
}


/* ---------------- customer account (email + code) ---------------- */
const STATUS_EN = { new: 'Received', confirmed: 'Confirmed', preparing: 'Preparing', shipped: 'Shipped', delivered: 'Delivered', canceled: 'Canceled', returned: 'Returned' };
function paintAcct() { $('#acctBtn').textContent = state.customer ? (state.customer.name || state.customer.email).split(' ')[0] : 'Sign in'; }
async function loadMe() { try { const r = await api('/shop/me'); state.customer = r.customer; } catch (e) { state.customer = null; } paintAcct(); }
function fieldErr(root, fields) {
  for (const [k, msg] of Object.entries(fields || {})) { const el = root.querySelector('[name=' + k + ']'); if (el) { const d = el.closest('.fld'); d.classList.add('bad'); $('.er', d).textContent = msg; } }
}
function clearErr(root) { $$('.fld', root).forEach((d) => { d.classList.remove('bad'); $('.er', d).textContent = ''; }); }
const JSONH = { 'Content-Type': 'application/json', 'X-Requested-With': 'mg' };
function openAccount() { if (state.customer) return openProfile(); openEmailStep(); }
function openEmailStep(email, name) {
  openModal('<button class="modal-close" aria-label="Close">✕</button><form class="acc" id="acForm" novalidate>' +
    '<h2>Sign in or create an account</h2><p class="hint">Enter your email. We will send you a 6-digit code. No password needed. New here? An account is created automatically.</p>' +
    '<div class="fld"><label>Email</label><input name="email" type="email" inputmode="email" autocomplete="email" maxlength="80" required><span class="er"></span></div>' +
    '<div class="fld"><label>Your name (new accounts)</label><input name="name" maxlength="60" autocomplete="name"><span class="er"></span></div>' +
    '<button class="btn" type="submit" id="acGo">Send me a code</button></form>');
  const f = $('#acForm'); f.email.value = email || ''; f.name.value = name || '';
  f.onsubmit = async (e) => {
    e.preventDefault(); clearErr(f);
    const b = $('#acGo'); b.disabled = true; b.textContent = 'Sending...';
    try { await api('/shop/code', { method: 'POST', headers: JSONH, body: JSON.stringify({ email: f.email.value }) }); openCodeStep(f.email.value.trim().toLowerCase(), f.name.value); }
    catch (err) { b.disabled = false; b.textContent = 'Send me a code'; fieldErr(f, err.fields); toast(err.message, 'err'); }
  };
}
function openCodeStep(email, name) {
  openModal('<button class="modal-close" aria-label="Close">✕</button><form class="acc" id="acForm" novalidate>' +
    '<h2>Check your email</h2><p class="hint">We sent a 6-digit code to <b>' + esc(email) + '</b>. It works for 10 minutes. Check spam if you do not see it.</p>' +
    '<div class="fld"><label>Code</label><input name="code" class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required><span class="er"></span></div>' +
    '<button class="btn" type="submit" id="acGo">Sign in</button>' +
    '<button class="link" type="button" id="acBack">Use a different email or send a new code</button></form>');
  const f = $('#acForm'); f.code.focus();
  $('#acBack').onclick = () => openEmailStep(email, name);
  f.onsubmit = async (e) => {
    e.preventDefault(); clearErr(f);
    const b = $('#acGo'); b.disabled = true; b.textContent = 'Checking...';
    try {
      const r = await api('/shop/verify', { method: 'POST', headers: JSONH, body: JSON.stringify({ email, code: f.code.value, name }) });
      state.customer = r.customer; paintAcct(); toast(r.isNew ? 'Account created. Welcome!' : 'Signed in'); openProfile();
    } catch (err) { b.disabled = false; b.textContent = 'Sign in'; fieldErr(f, err.fields); toast(err.message, 'err'); }
  };
}
async function openProfile() {
  const c = state.customer;
  openModal('<button class="modal-close" aria-label="Close">✕</button><div class="acc"><h2>My account</h2><p class="hint">' + esc(c.email) + '</p>' +
    '<form id="pfForm" novalidate style="display:grid;gap:14px">' +
    '<div class="fld"><label>Full name</label><input name="name" maxlength="60" value="' + esc(c.name) + '"><span class="er"></span></div>' +
    '<div class="two"><div class="fld"><label>Mobile</label><input name="phone" inputmode="tel" maxlength="20" value="' + esc(c.phone) + '"><span class="er"></span></div>' +
    '<div class="fld"><label>City</label><input name="city" maxlength="60" value="' + esc(c.city) + '"><span class="er"></span></div></div>' +
    '<div class="fld"><label>Address</label><textarea name="address" rows="2" maxlength="250">' + esc(c.address) + '</textarea><span class="er"></span></div>' +
    '<button class="btn" type="submit" id="pfSave">Save details</button></form><hr>' +
    '<h2 style="font-size:1.2rem">My orders</h2><div class="orders" id="myOrders"><p class="hint">Loading...</p></div><hr>' +
    '<button class="link" id="acOut" type="button">Sign out</button></div>');
  const f = $('#pfForm');
  f.onsubmit = async (e) => {
    e.preventDefault(); clearErr(f);
    try { const r = await api('/shop/me', { method: 'PATCH', headers: JSONH, body: JSON.stringify(Object.fromEntries(new FormData(f).entries())) }); state.customer = r.customer; paintAcct(); toast('Saved'); }
    catch (err) { fieldErr(f, err.fields); toast(err.message, 'err'); }
  };
  $('#acOut').onclick = async () => { try { await api('/shop/logout', { method: 'POST', headers: JSONH, body: '{}' }); } catch (e) {} state.customer = null; paintAcct(); closeModal(); toast('Signed out'); };
  try {
    const r = await api('/shop/orders'); const box = $('#myOrders'); if (!box) return;
    box.innerHTML = r.rows.length ? r.rows.map((o) => '<div class="ord"><div class="top"><b>Order #' + esc(o.number) + '</b><span class="badge">' + esc(STATUS_EN[o.status] || o.status) + '</span></div>' +
      '<small>' + esc(new Date(o.createdAt).toLocaleDateString('en-GB')) + '</small>' +
      o.items.map((l) => '<div>' + esc(l.qty) + ' x ' + esc(l.name) + ' <small>(' + esc(l.sizeName) + ' / ' + esc(l.colorName) + ')</small></div>').join('') +
      '<div><b>' + money(o.total) + '</b></div></div>').join('') : '<p class="hint">No orders yet. Orders you place while signed in show up here.</p>';
  } catch (e) {}
}
$('#acctBtn').onclick = openAccount;

/* ---------------- wiring ---------------- */
$('#cartBtn').onclick = () => $('#drawer').classList.toggle('open');
$('#closeCart').onclick = () => $('#drawer').classList.remove('open');
$('#checkoutBtn').onclick = () => { $('#drawer').classList.remove('open'); openCheckout(); };
$('#menuBtn').onclick = () => $('#nav').classList.toggle('open');
$$('#nav a').forEach((a) => a.addEventListener('click', () => $('#nav').classList.remove('open')));

$('#contactForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const s = state.data.settings;
  const f = new FormData(e.target);
  const text = 'Hello ' + (s.nameEn || 'ELAN') + ', my name is ' + f.get('name') + ' (' + f.get('phone') + '). ' + (f.get('message') || '');
  const wa = (s.whatsapp || '').replace(/\D/g, '');
  if (wa) { window.open('https://wa.me/' + wa + '?text=' + encodeURIComponent(text), '_blank'); }
  else if (s.email) { window.location.href = 'mailto:' + s.email + '?subject=' + encodeURIComponent('Website message') + '&body=' + encodeURIComponent(text); }
  $('#formMsg').textContent = 'Thanks! We will get back to you soon.';
  e.target.reset();
});

async function loadPublic() {
  const d = await api('/public');
  state.data = d;
  const cur = d.settings.currency || 'EGP';
  state.cur = /[A-Za-z]/.test(cur) ? cur : 'EGP';
  paintContent();
  paintCollections();
  paintFilters();
  setFilter(state.filter);
  paintCart();
}

loadMe();
loadPublic().catch((e) => {
  console.error(e);
  $('#grid').innerHTML = '<p class="empty">Could not load the catalogue. Is the server running?</p>';
});
