'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('./store');
const { buildSeed } = require('./seed');

const ROOT = path.join(__dirname, '..');
const PORT = +process.env.PORT || 3200;
let db;

/* ---------- constants ---------- */
const PERMS = ['dashboard', 'orders', 'products', 'stock', 'catalog', 'customers', 'content', 'store', 'reports', 'users', 'activity', 'settings'];
const ROLE_PERMS = {
  admin: PERMS,
  orders: ['dashboard', 'orders', 'customers'],
  stock: ['dashboard', 'products', 'stock', 'catalog'],
};
const ORDER_STATUS = {
  new: 'طلب جديد', confirmed: 'تم التأكيد', preparing: 'قيد التجهيز', shipped: 'تم الشحن',
  delivered: 'تم التسليم', canceled: 'ملغي', returned: 'مرتجع',
};
const OPEN_STATUS = ['new', 'confirmed', 'preparing', 'shipped'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };

/* ---------- helpers ---------- */
const clean = (s) => String(s).replace(/[<>]/g, '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
const nid = (col) => String(++db.seq[col]);
const now = () => new Date().toISOString();
const persist = () => store.save(db);
class HttpError extends Error { constructor(code, msg, fields) { super(msg); this.code = code; this.fields = fields; } }
const bad = (msg, fields) => new HttpError(400, msg, fields);

function hashPw(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex'); }
function checkPw(pw, stored) {
  const [salt, h] = String(stored).split(':');
  const a = crypto.scryptSync(pw, salt, 64), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');

function validate(fields, body, partial) {
  const out = {}, err = {};
  for (const [k, f] of Object.entries(fields)) {
    let v = body[k];
    if (v === undefined) {
      if (partial) continue;
      if (f.req) { err[k] = 'مطلوب'; continue; }
      out[k] = f.def !== undefined ? f.def : f.t === 'b' ? false : f.t === 's' || f.t === 'img' ? '' : f.t === 'arr' ? [] : null;
      continue;
    }
    switch (f.t) {
      case 's':
        if (v === null) v = '';
        if (typeof v !== 'string') { err[k] = 'نص غير صالح'; break; }
        v = clean(v);
        if (f.req && !v) { err[k] = 'مطلوب'; break; }
        if (v.length > (f.max || 200)) { err[k] = 'أطول من المسموح (' + (f.max || 200) + ' حرف)'; break; }
        if (f.re && v && !f.re.test(v)) { err[k] = f.msg || 'قيمة غير صالحة'; break; }
        out[k] = v; break;
      case 'n':
        if (v === null || v === '') { if (f.req) err[k] = 'مطلوب'; else out[k] = null; break; }
        v = Number(v);
        if (!isFinite(v) || v < (f.min ?? 0) || v > (f.max ?? 1e8)) { err[k] = 'رقم غير صالح'; break; }
        out[k] = Math.round(v * 100) / 100; break;
      case 'i':
        if (v === null || v === '') { if (f.req) err[k] = 'مطلوب'; else out[k] = 0; break; }
        v = Math.floor(Number(v));
        if (!isFinite(v) || v < (f.min ?? 0) || v > (f.max ?? 1e6)) { err[k] = 'رقم غير صالح'; break; }
        out[k] = v; break;
      case 'b': out[k] = v === true || v === 'true' || v === 1; break;
      case 'd':
        if (v === null || v === '') { if (f.req) err[k] = 'مطلوب'; else out[k] = null; break; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || isNaN(Date.parse(v))) { err[k] = 'تاريخ غير صالح'; break; }
        out[k] = v; break;
      case 'img':
        if (v === null || v === '') { if (f.req) err[k] = 'الصورة مطلوبة'; else out[k] = ''; break; }
        if (typeof v !== 'string' || !/^(img\/[\w\-./]+|media\/[\w.]+|https:\/\/[^\s<>"']+)$/.test(v) || v.includes('..')) { err[k] = 'مسار صورة غير صالح'; break; }
        out[k] = v; break;
      case 'imgs':
        if (!Array.isArray(v) || v.length > (f.len || 6)) { err[k] = 'صور غير صالحة'; break; }
        if (v.some((x) => typeof x !== 'string' || !/^(img\/[\w\-./]+|media\/[\w.]+|https:\/\/[^\s<>"']+)$/.test(x) || x.includes('..'))) { err[k] = 'مسار صورة غير صالح'; break; }
        out[k] = v; break;
      case 'ref':
        if (!db[f.col].some((x) => x.id === String(v))) { err[k] = 'اختيار غير موجود'; break; }
        out[k] = String(v); break;
      case 'arr':
        if (!Array.isArray(v) || v.length > (f.len || 20) || v.some((x) => typeof x !== 'string' || clean(x).length > (f.max || 100))) { err[k] = 'قائمة غير صالحة'; break; }
        out[k] = v.map(clean); break;
      case 'enum':
        if (!f.values.includes(v)) { err[k] = 'قيمة غير صالحة'; break; }
        out[k] = v; break;
    }
  }
  if (Object.keys(err).length) throw bad('راجع الحقول المحددة', err);
  return out;
}

const PHONE = /^\+?[\d\s\-()]{7,20}$/;
const PRODUCT_F = {
  name: { t: 's', req: 1, max: 90 }, cat: { t: 'ref', col: 'categories', req: 1 },
  desc: { t: 's', max: 500 }, details: { t: 's', max: 500 },
  price: { t: 'n', req: 1, min: 0 }, salePrice: { t: 'n', min: 0 },
  images: { t: 'imgs', len: 6 }, sizes: { t: 'arr', len: 20, max: 20 }, colors: { t: 'arr', len: 20, max: 20 },
  active: { t: 'b', def: true }, featured: { t: 'b' },
};
const SCHEMAS = {
  categories: { perm: 'catalog', fields: { name: { t: 's', req: 1, max: 50 }, nameEn: { t: 's', max: 50 }, image: { t: 'img' }, active: { t: 'b', def: true } }, label: 'تصنيف', title: 'name' },
  sizes: { perm: 'catalog', fields: { name: { t: 's', req: 1, max: 20 }, active: { t: 'b', def: true } }, label: 'مقاس', title: 'name' },
  colors: { perm: 'catalog', fields: { name: { t: 's', req: 1, max: 30 }, hex: { t: 's', max: 7, re: /^#[0-9a-fA-F]{6}$/, msg: 'لون بصيغة #RRGGBB' }, active: { t: 'b', def: true } }, label: 'لون', title: 'name' },
};
const SETTINGS_F = {
  name: { t: 's', req: 1, max: 60 }, nameEn: { t: 's', max: 40 },
  phone: { t: 's', max: 20, re: PHONE, msg: 'رقم هاتف غير صالح' },
  whatsapp: { t: 's', max: 20, re: /^\d{8,16}$/, msg: 'أرقام فقط بالصيغة الدولية بدون +' },
  email: { t: 's', max: 80, re: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, msg: 'بريد غير صالح' },
  address: { t: 's', max: 200 }, city: { t: 's', max: 60 }, hours: { t: 's', max: 120 },
  facebook: { t: 's', max: 300, re: /^https:\/\/[^\s"'<>]+$/, msg: 'رابط غير صالح' },
  instagram: { t: 's', max: 300, re: /^https:\/\/[^\s"'<>]+$/, msg: 'رابط غير صالح' },
  tiktok: { t: 's', max: 300, re: /^https:\/\/[^\s"'<>]+$/, msg: 'رابط غير صالح' },
  currency: { t: 's', req: 1, max: 12 }, shippingFee: { t: 'n', min: 0, max: 10000 },
  freeShippingFrom: { t: 'n', min: 0, max: 1000000 }, announcement: { t: 's', max: 120 },
  lowStock: { t: 'i', min: 0, max: 999 }, acceptOrders: { t: 'b' },
};
const CONTENT_F = {
  logo: { t: 'img' }, heroImage: { t: 'img' }, heroKicker: { t: 's', max: 40 }, heroTitle: { t: 's', req: 1, max: 60 },
  heroSub: { t: 's', max: 90 }, collectionsTitle: { t: 's', max: 40 }, bestTitle: { t: 's', max: 40 },
  aboutTitle: { t: 's', max: 40 }, aboutText: { t: 's', max: 900 }, aboutImage: { t: 'img' },
  lookbookTitle: { t: 's', max: 40 }, lookbookImage: { t: 'img' }, promiseTitle: { t: 's', max: 60 },
  promiseText: { t: 's', max: 300 }, footerNote: { t: 's', max: 200 }, metaDescription: { t: 's', max: 300 },
};

/* ---------- activity / notifications / live events ---------- */
const adminClients = new Set(), publicClients = new Set();
function sse(set, ev, data, filter) {
  const msg = 'event: ' + ev + '\ndata: ' + JSON.stringify(data) + '\n\n';
  for (const c of set) { if (!filter || filter(c)) { try { c.res.write(msg); } catch (e) { set.delete(c); } } }
}
let pubTimer;
const publicChanged = () => { clearTimeout(pubTimer); pubTimer = setTimeout(() => sse(publicClients, 'public', { ts: Date.now() }), 250); };
function log(user, action, detail) {
  db.activity.unshift({ id: nid('activity'), user: user ? user.name || user.username : 'زائر', username: user ? user.username : '', action, detail: detail || '', at: now() });
  if (db.activity.length > 3000) db.activity.length = 3000;
}
const NOTIF_PERM = { order_new: 'orders', order_status: 'orders', low_stock: 'stock' };
function notify(type, title, body, ref) {
  const n = { id: nid('notifications'), type, title, body, ref: ref || '', read: [], at: now() };
  db.notifications.unshift(n);
  if (db.notifications.length > 1000) db.notifications.length = 1000;
  sse(adminClients, 'notify', { n, sound: type === 'order_new' }, (c) => can(c.user, NOTIF_PERM[type]));
  return n;
}
function can(user, perm) { return !!user && (user.role === 'admin' || (Array.isArray(user.perms) && user.perms.includes(perm))); }
const effPerms = (u) => (u.role === 'admin' ? PERMS : (u.perms || []).filter((p) => PERMS.includes(p)));
const publicUser = (u) => ({ id: u.id, username: u.username, name: u.name, role: u.role, perms: effPerms(u), active: u.active, createdAt: u.createdAt, lastLogin: u.lastLogin || null });

/* ---------- http plumbing ---------- */
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new HttpError(413, 'الملف أكبر من المسموح')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function readJSON(req) {
  const buf = await readBody(req, 200 * 1024);
  if (!buf.length) return {};
  try { const j = JSON.parse(buf.toString('utf8')); if (j === null || typeof j !== 'object') throw 0; return j; } catch (e) { throw bad('بيانات غير صالحة'); }
}
const send = (res, code, obj, headers) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, headers)); res.end(JSON.stringify(obj)); };
const cookieOf = (req, name) => { const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '=')); return m ? decodeURIComponent(m.slice(name.length + 1)) : null; };
const ipOf = (req) => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();

const buckets = new Map();
function limit(key, max, ms) {
  const t = Date.now(); const b = (buckets.get(key) || []).filter((x) => t - x < ms);
  if (b.length >= max) { buckets.set(key, b); throw new HttpError(429, 'محاولات كثيرة. حاول بعد شوية'); }
  b.push(t); buckets.set(key, b);
}
setInterval(() => { const t = Date.now(); for (const [k, v] of buckets) if (!v.some((x) => t - x < 3600e3)) buckets.delete(k); for (const [h, s] of Object.entries(db ? db.sessions : {})) if (s.exp < t) delete db.sessions[h]; }, 600e3).unref();

function sessionUser(req) {
  const tok = cookieOf(req, 'mg_sid'); if (!tok) return null;
  const s = db.sessions[sha(tok)]; if (!s || s.exp < Date.now()) return null;
  const u = db.users.find((x) => x.id === s.uid);
  return u && u.active ? u : null;
}
function startSession(req, res, user, remember) {
  const tok = crypto.randomBytes(32).toString('hex');
  const ttl = remember ? 30 * 864e5 : 12 * 36e5;
  db.sessions[sha(tok)] = { uid: user.id, exp: Date.now() + ttl };
  user.lastLogin = now();
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return 'mg_sid=' + tok + '; HttpOnly; SameSite=Strict; Path=/' + secure + (remember ? '; Max-Age=' + ttl / 1000 : '');
}

/* ---------- product helpers ---------- */
function stockOf(p) { return (p.variants || []).reduce((n, v) => n + (v.stock || 0), 0); }
function variantOf(p, size, color) { return (p.variants || []).find((v) => v.size === size && v.color === color); }
function buildVariants(p, stocks) {
  const list = [];
  for (const s of p.sizes) for (const c of p.colors) {
    const prev = variantOf(p, s, c);
    const fromBody = (stocks || []).find((v) => v && v.size === s && v.color === c);
    const stock = fromBody && fromBody.stock != null ? Math.max(0, Math.floor(Number(fromBody.stock) || 0)) : (prev ? prev.stock : 0);
    list.push({ size: s, color: c, stock, sku: (fromBody && fromBody.sku) || (prev && prev.sku) || '' });
  }
  return list;
}
const sizeName = (id) => (db.sizes.find((x) => x.id === id) || {}).name || id;
const colorName = (id) => (db.colors.find((x) => x.id === id) || {}).name || id;
const colorHex = (id) => (db.colors.find((x) => x.id === id) || {}).hex || '#999';

/* ---------- public data ---------- */
const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
function publicProduct(p) {
  return {
    id: p.id, cat: p.cat, name: p.name, desc: p.desc, details: p.details,
    price: p.price, salePrice: p.salePrice, images: p.images || [], featured: !!p.featured,
    sizes: p.sizes.filter((s) => p.variants.some((v) => v.size === s && v.stock > 0)),
    colors: p.colors.map((c) => ({ id: c, name: colorName(c), hex: colorHex(c) })),
    stock: stockOf(p),
    variants: p.variants.map((v) => ({ size: v.size, color: v.color, stock: v.stock })),
  };
}
function publicData() {
  const cats = db.categories.filter((c) => c.active).sort((a, b) => a.sort - b.sort);
  const ids = new Set(cats.map((c) => c.id));
  return {
    settings: db.settings, content: db.content, categories: cats,
    products: db.products.filter((p) => p.active && ids.has(p.cat)).sort((a, b) => a.sort - b.sort).map(publicProduct),
    sizes: db.sizes.filter((s) => s.active).sort((a, b) => a.sort - b.sort).map((s) => ({ id: s.id, name: s.name })),
  };
}

/* ---------- routes ---------- */
const routes = [];
const R = (m, p, perm, h) => routes.push({ m, perm, h, re: new RegExp('^' + p.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$') });

R('GET', '/api/public', false, () => [200, publicData()]);
R('GET', '/api/health', false, () => [200, { ok: true }]);

/* ---------- حسابات عملاء المتجر (إيميل + كلمة مرور) ---------- */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normEmail = (x) => String(x == null ? '' : x).trim().toLowerCase();
function customerOf(req) {
  const tok = cookieOf(req, 'cu_sid'); if (!tok) return null;
  const s = db.sessions[sha(tok)]; if (!s || !s.cid || s.exp < Date.now()) return null;
  return (db.customers || []).find((c) => c.id === s.cid) || null;
}
const publicCustomer = (c) => ({ id: c.id, email: c.email, name: c.name, phone: c.phone || '', city: c.city || '', address: c.address || '' });
function startCustomerSession(req, c) {
  const tok = crypto.randomBytes(32).toString('hex'), ttl = 30 * 864e5;
  db.sessions[sha(tok)] = { cid: c.id, exp: Date.now() + ttl };
  c.lastLogin = now();
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  return 'cu_sid=' + tok + '; HttpOnly; SameSite=Strict; Path=/' + secure + '; Max-Age=' + ttl / 1000;
}
R('GET', '/api/shop/me', false, (ctx) => { const c = customerOf(ctx.req); return [200, { customer: c ? publicCustomer(c) : null }]; });
/* دخول بالإيميل وكود تأكيد (بدون كلمة مرور) */
const codes = new Map(); // email -> { h, exp, tries, last }
setInterval(() => { const t = Date.now(); for (const [k, v] of codes) if (v.exp < t) codes.delete(k); }, 300e3).unref();
async function sendMail(to, subject, text) {
  const from = process.env.MAIL_FROM || '';
  const name = process.env.MAIL_FROM_NAME || 'ELAN';
  if (process.env.BREVO_API_KEY && from) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ sender: { name, email: from }, to: [{ email: to }], subject, textContent: text }) });
    if (!r.ok) throw new Error('brevo ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return;
  }
  if (process.env.RESEND_API_KEY && from) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ from: name + ' <' + from + '>', to: [to], subject, text }) });
    if (!r.ok) throw new Error('resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return;
  }
  if (process.env.MAIL_DEV === '1') { console.log('[MAIL_DEV] to=' + to + ' | ' + text.replace(/\n/g, ' ')); return; }
  throw new HttpError(503, 'Email sign-in is not available yet. Please try again later.');
}
R('POST', '/api/shop/code', false, async (ctx) => {
  const email = normEmail(ctx.body.email);
  if (!EMAIL_RE.test(email) || email.length > 80) throw bad('Please enter a valid email', { email: 'Invalid email' });
  limit('ccode:' + ctx.ip, 12, 3600e3); limit('ccodeu:' + email, 5, 3600e3);
  const prev = codes.get(email);
  if (prev && Date.now() - prev.last < 45e3) throw new HttpError(429, 'Please wait a moment before asking for another code');
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  await sendMail(email, 'Your ELAN sign-in code: ' + code, 'Your ELAN sign-in code is ' + code + '\n\nIt expires in 10 minutes. If you did not ask for it, you can ignore this email.');
  codes.set(email, { h: sha(email + ':' + code), exp: Date.now() + 10 * 60e3, tries: 0, last: Date.now() });
  return [200, { ok: true }];
});
R('POST', '/api/shop/verify', false, async (ctx) => {
  const email = normEmail(ctx.body.email), code = String(ctx.body.code || '').replace(/\D/g, '');
  limit('cver:' + ctx.ip, 30, 3600e3);
  const e = codes.get(email);
  if (!e || e.exp < Date.now()) throw bad('The code expired. Please ask for a new one.', { code: 'Expired' });
  if (++e.tries > 5) { codes.delete(email); throw bad('Too many attempts. Please ask for a new code.', { code: 'Too many attempts' }); }
  if (code.length !== 6 || sha(email + ':' + code) !== e.h) throw bad('That code is not right', { code: 'Wrong code' });
  codes.delete(email);
  db.customers = db.customers || [];
  let c = db.customers.find((x) => x.email === email), isNew = false;
  if (!c) {
    isNew = true;
    const nm = String(ctx.body.name || '').trim().slice(0, 60) || email.split('@')[0];
    c = { id: nid('customers'), email, name: clean(nm), phone: '', city: '', address: '', createdAt: now() };
    db.customers.push(c);
    notify('customer_new', 'عميل جديد: ' + c.name, c.email, c.id);
    log(null, 'حساب عميل جديد', c.email);
  }
  const cookie = startCustomerSession(ctx.req, c);
  await persist();
  return [200, { customer: publicCustomer(c), isNew }, { 'Set-Cookie': cookie }];
});
R('POST', '/api/shop/logout', false, async (ctx) => {
  const tok = cookieOf(ctx.req, 'cu_sid');
  if (tok) { delete db.sessions[sha(tok)]; await persist(); }
  return [200, { ok: true }, { 'Set-Cookie': 'cu_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' }];
});
R('PATCH', '/api/shop/me', false, async (ctx) => {
  const c = customerOf(ctx.req); if (!c) throw new HttpError(401, 'Please sign in');
  const v = validate({ name: { t: 's', req: 1, max: 60 }, phone: { t: 's', max: 20 }, city: { t: 's', max: 60 }, address: { t: 's', max: 250 } }, ctx.body);
  if (v.phone && !PHONE.test(v.phone)) throw bad('Invalid mobile number', { phone: 'Invalid number' });
  Object.assign(c, v); await persist();
  return [200, { customer: publicCustomer(c) }];
});
R('GET', '/api/shop/orders', false, (ctx) => {
  const c = customerOf(ctx.req); if (!c) throw new HttpError(401, 'Please sign in');
  const rows = db.orders.filter((o) => o.customerId === c.id).map((o) => ({
    number: o.number, createdAt: o.createdAt, status: o.status, total: o.total, shipping: o.shipping,
    items: o.items.map((l) => ({ name: l.name, sizeName: l.sizeName, colorName: l.colorName, qty: l.qty, price: l.price })),
  }));
  return [200, { rows }];
});

/* طلب جديد من الموقع */
R('POST', '/api/orders', false, async (ctx) => {
  limit('ord:' + ctx.ip, 10, 10 * 60e3);
  if (!db.settings.acceptOrders) throw new HttpError(403, 'استقبال الطلبات متوقف حاليًا');
  const b = ctx.body;
  const cu = customerOf(ctx.req);
  const v = validate({
    name: { t: 's', req: 1, max: 60 }, phone: { t: 's', req: 1, max: 20, re: PHONE, msg: 'رقم الموبايل غير صالح' },
    address: { t: 's', req: 1, max: 250 }, city: { t: 's', req: 1, max: 60 }, note: { t: 's', max: 300 },
  }, b);
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 25) throw bad('الطلب فاضي');
  const lines = []; let subtotal = 0;
  for (const l of b.items) {
    const p = db.products.find((x) => x.id === String(l && l.pid) && x.active);
    const qty = Math.floor(Number(l && l.qty));
    if (!p || !(qty >= 1 && qty <= 20)) throw bad('قطعة غير صالحة في الطلب');
    const size = String(l.size || ''), color = String(l.color || '');
    const vr = variantOf(p, size, color);
    if (!vr) throw bad('اختيار المقاس أو اللون غير متاح لـ "' + p.name + '"');
    if (vr.stock < qty) throw bad('"' + p.name + '" (' + sizeName(size) + ' / ' + colorName(color) + ') الكمية المتاحة ' + vr.stock + ' بس');
    const unit = p.salePrice != null ? p.salePrice : p.price;
    if (unit == null) throw bad('سعر "' + p.name + '" غير محدد');
    lines.push({ pid: p.id, name: p.name, size, sizeName: sizeName(size), color, colorName: colorName(color), price: unit, qty });
    subtotal += unit * qty;
  }
  const s = db.settings;
  const shipping = s.freeShippingFrom && subtotal >= s.freeShippingFrom ? 0 : (s.shippingFee || 0);
  const o = {
    id: nid('orders'), number: db.seq.orders, name: v.name, phone: v.phone, address: v.address, city: v.city, note: v.note,
    customerId: cu ? cu.id : '', email: cu ? cu.email : '',
    items: lines, subtotal, shipping, total: subtotal + shipping, payment: 'cod',
    status: 'new', createdAt: now(), history: [{ status: 'new', at: now(), by: 'العميل' }],
  };
  for (const l of lines) { const p = db.products.find((x) => x.id === l.pid); variantOf(p, l.size, l.color).stock -= l.qty; }
  db.orders.unshift(o);
  if (cu) { cu.phone = cu.phone || o.phone; cu.city = cu.city || o.city; cu.address = cu.address || o.address; }
  notify('order_new', 'طلب جديد #' + o.number, o.name + ' - ' + lines.reduce((n, l) => n + l.qty, 0) + ' قطعة - ' + o.total + ' ' + s.currency, o.id);
  log(null, 'طلب جديد', '#' + o.number);
  sse(adminClients, 'data', { col: 'orders' }, (c) => can(c.user, 'orders') || can(c.user, 'dashboard') || can(c.user, 'reports'));
  publicChanged();
  await persist();
  checkLowStock(lines.map((l) => l.pid));
  return [201, { ok: true, id: o.id, number: o.number }];
});

/* تنبيه مخزون منخفض */
function checkLowStock(pids) {
  const s = db.settings, seen = new Set();
  for (const p of db.products) {
    if (pids && !pids.includes(p.id)) continue;
    const low = p.variants.filter((v) => v.stock <= s.lowStock);
    if (!low.length || !p.active) continue;
    const key = p.id + ':' + low.map((v) => v.size + v.color).join(',');
    if (seen.has(key)) continue; seen.add(key);
    if (db.notifications.some((n) => n.type === 'low_stock' && n.ref === p.id && !n.read.length)) continue;
    notify('low_stock', 'مخزون منخفض: ' + p.name, low.map((v) => sizeName(v.size) + '/' + colorName(v.color) + ': ' + v.stock).join(' · '), p.id);
  }
}

/* auth */
R('GET', '/api/auth/state', false, (ctx) => [200, { needsSetup: db.users.length === 0, user: ctx.user ? publicUser(ctx.user) : null }]);
R('POST', '/api/auth/setup', false, async (ctx) => {
  if (db.users.length) throw new HttpError(403, 'تم إنشاء المدير بالفعل');
  limit('setup:' + ctx.ip, 10, 600e3);
  const v = validate({ username: { t: 's', req: 1, max: 30, re: /^[a-zA-Z0-9_.-]{3,30}$/, msg: 'حروف إنجليزية وأرقام فقط (3 على الأقل)' }, name: { t: 's', req: 1, max: 60 } }, ctx.body);
  const pw = String(ctx.body.password || '');
  if (pw.length < 8) throw bad('كلمة المرور 8 أحرف على الأقل', { password: 'قصيرة' });
  const u = { id: nid('users'), username: v.username.toLowerCase(), name: v.name, role: 'admin', perms: [], active: true, pw: hashPw(pw), createdAt: now() };
  db.users.push(u);
  const cookie = startSession(ctx.req, ctx.res, u, false);
  log(u, 'إنشاء حساب المدير', u.username);
  await persist();
  return [200, { user: publicUser(u) }, { 'Set-Cookie': cookie }];
});
R('POST', '/api/auth/login', false, async (ctx) => {
  const un = String(ctx.body.username || '').toLowerCase().trim();
  limit('login:' + ctx.ip, 15, 10 * 60e3); limit('loginu:' + un, 6, 10 * 60e3);
  const u = db.users.find((x) => x.username === un);
  if (!u || !u.active || !checkPw(String(ctx.body.password || ''), u.pw)) { await new Promise((r) => setTimeout(r, 400)); throw new HttpError(401, 'اسم المستخدم أو كلمة المرور غير صحيحة'); }
  const cookie = startSession(ctx.req, ctx.res, u, !!ctx.body.remember);
  log(u, 'تسجيل دخول');
  await persist();
  return [200, { user: publicUser(u) }, { 'Set-Cookie': cookie }];
});
R('POST', '/api/auth/logout', false, async (ctx) => {
  const tok = cookieOf(ctx.req, 'mg_sid');
  if (tok) delete db.sessions[sha(tok)];
  if (ctx.user) log(ctx.user, 'تسجيل خروج');
  await persist();
  return [200, { ok: true }, { 'Set-Cookie': 'mg_sid=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' }];
});
R('POST', '/api/me/password', null, async (ctx) => {
  const { current, next } = ctx.body;
  if (!checkPw(String(current || ''), ctx.user.pw)) throw bad('كلمة المرور الحالية غير صحيحة', { current: 'غير صحيحة' });
  if (String(next || '').length < 8) throw bad('كلمة المرور الجديدة 8 أحرف على الأقل', { next: 'قصيرة' });
  ctx.user.pw = hashPw(String(next));
  const keep = sha(cookieOf(ctx.req, 'mg_sid'));
  for (const [h, s] of Object.entries(db.sessions)) if (s.uid === ctx.user.id && h !== keep) delete db.sessions[h];
  log(ctx.user, 'تغيير كلمة المرور');
  await persist();
  return [200, { ok: true }];
});

/* live stream */
R('GET', '/api/stream', null, (ctx) => {
  ctx.res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  ctx.res.write('retry: 4000\n\n');
  const c = { res: ctx.res, user: ctx.user }; adminClients.add(c);
  const hb = setInterval(() => ctx.res.write(': hb\n\n'), 20000);
  ctx.req.on('close', () => { clearInterval(hb); adminClients.delete(c); });
  return null;
});
R('GET', '/api/public-stream', false, (ctx) => {
  ctx.res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  ctx.res.write('retry: 5000\n\n');
  const c = { res: ctx.res }; publicClients.add(c);
  const hb = setInterval(() => ctx.res.write(': hb\n\n'), 20000);
  ctx.req.on('close', () => { clearInterval(hb); publicClients.delete(c); });
  return null;
});

/* dashboard */
const anyOf = (...p) => p;
R('GET', '/api/dashboard', 'dashboard', () => {
  const today = cairoToday();
  const dayOf = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(iso));
  const paid = (o) => o.status !== 'canceled' && o.status !== 'returned';
  const orders = db.orders;
  const todayOrders = orders.filter((o) => dayOf(o.createdAt) === today && paid(o));
  const days = [];
  for (let i = 13; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5); days.push(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d)); }
  const series = days.map((d) => {
    const list = orders.filter((o) => dayOf(o.createdAt) === d && paid(o));
    return { day: d, orders: list.length, total: list.reduce((n, o) => n + o.total, 0) };
  });
  const month = orders.filter((o) => paid(o) && dayOf(o.createdAt) >= days[0]);
  return [200, {
    currency: db.settings.currency, lowStockAt: db.settings.lowStock,
    today: { orders: todayOrders.length, revenue: todayOrders.reduce((n, o) => n + o.total, 0) },
    pending: orders.filter((o) => o.status === 'new').length,
    open: orders.filter((o) => OPEN_STATUS.includes(o.status)).length,
    products: db.products.filter((p) => p.active).length,
    outOfStock: db.products.filter((p) => p.active && stockOf(p) === 0).length,
    lowStock: db.products.filter((p) => p.active && stockOf(p) > 0 && p.variants.some((v) => v.stock <= db.settings.lowStock)).length,
    revenue14: month.reduce((n, o) => n + o.total, 0), orders14: month.length,
    series,
    recent: orders.slice(0, 6).map((o) => ({ id: o.id, number: o.number, name: o.name, total: o.total, status: o.status, createdAt: o.createdAt, items: o.items.map((l) => ({ name: l.name, qty: l.qty, size: l.sizeName, color: l.colorName })) })),
    top: topProducts(30).slice(0, 5),
  }];
});
function topProducts(days) {
  const from = new Date(Date.now() - days * 864e5);
  const map = new Map();
  for (const o of db.orders) {
    if (o.status === 'canceled' || o.status === 'returned') continue;
    if (new Date(o.createdAt) < from) continue;
    for (const l of o.items) {
      const k = l.pid;
      const cur = map.get(k) || { pid: k, name: l.name, qty: 0, total: 0 };
      cur.qty += l.qty; cur.total += l.price * l.qty; map.set(k, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty);
}

/* orders (admin) */
R('GET', '/api/orders', anyOf('orders', 'dashboard', 'reports'), () => [200, { rows: db.orders, statuses: ORDER_STATUS }]);
R('PATCH', '/api/orders/:id/status', 'orders', async (ctx) => {
  const o = db.orders.find((x) => x.id === ctx.params.id); if (!o) throw new HttpError(404, 'غير موجود');
  const st = ctx.body.status; if (!ORDER_STATUS[st]) throw bad('حالة غير صالحة');
  if (o.status === st) return [200, { row: o }];
  const old = o.status;
  /* إرجاع الكمية للمخزون عند الإلغاء أو الارتجاع */
  if (['canceled', 'returned'].includes(st) && !['canceled', 'returned'].includes(old)) {
    for (const l of o.items) { const p = db.products.find((x) => x.id === l.pid); const v = p && variantOf(p, l.size, l.color); if (v) v.stock += l.qty; }
  }
  if (old === 'canceled' && st !== 'canceled' && st !== 'returned') {
    for (const l of o.items) { const p = db.products.find((x) => x.id === l.pid); const v = p && variantOf(p, l.size, l.color); if (v) v.stock = Math.max(0, v.stock - l.qty); }
  }
  o.status = st; o.history.push({ status: st, at: now(), by: ctx.user.name });
  notify('order_status', 'طلب #' + o.number + ': ' + ORDER_STATUS[st], o.name, o.id);
  log(ctx.user, 'تغيير حالة طلب', '#' + o.number + ' من "' + ORDER_STATUS[old] + '" إلى "' + ORDER_STATUS[st] + '"');
  sse(adminClients, 'data', { col: 'orders' }, (c) => c.user.id !== ctx.user.id);
  publicChanged();
  await persist();
  return [200, { row: o }];
});
R('PATCH', '/api/orders/:id', 'orders', async (ctx) => {
  const o = db.orders.find((x) => x.id === ctx.params.id); if (!o) throw new HttpError(404, 'غير موجود');
  const v = validate({ name: { t: 's', max: 60 }, phone: { t: 's', max: 20, re: PHONE, msg: 'رقم غير صالح' }, address: { t: 's', max: 250 }, city: { t: 's', max: 60 }, note: { t: 's', max: 300 } }, ctx.body, true);
  Object.assign(o, v);
  log(ctx.user, 'تعديل طلب', '#' + o.number);
  await persist();
  return [200, { row: o }];
});
R('DELETE', '/api/orders/:id', 'orders', async (ctx) => {
  const i = db.orders.findIndex((x) => x.id === ctx.params.id); if (i < 0) throw new HttpError(404, 'غير موجود');
  const o = db.orders[i];
  if (OPEN_STATUS.includes(o.status)) for (const l of o.items) { const p = db.products.find((x) => x.id === l.pid); const v = p && variantOf(p, l.size, l.color); if (v) v.stock += l.qty; }
  db.orders.splice(i, 1);
  log(ctx.user, 'حذف طلب', '#' + o.number);
  publicChanged(); await persist();
  return [200, { ok: true }];
});

/* products */
R('GET', '/api/products', anyOf('products', 'stock', 'dashboard', 'reports'), () => [200, { rows: db.products.slice().sort((a, b) => a.sort - b.sort), categories: db.categories, sizes: db.sizes, colors: db.colors }]);
function productPayload(v, old) {
  const p = Object.assign({}, old || {}, v);
  if (!p.sizes.length) throw bad('اختار مقاس واحد على الأقل', { sizes: 'مطلوب' });
  if (!p.colors.length) throw bad('اختار لون واحد على الأقل', { colors: 'مطلوب' });
  const okS = p.sizes.filter((s) => db.sizes.some((x) => x.id === s));
  const okC = p.colors.filter((c) => db.colors.some((x) => x.id === c));
  if (okS.length !== p.sizes.length) throw bad('مقاس غير موجود', { sizes: 'غير صالح' });
  if (okC.length !== p.colors.length) throw bad('لون غير موجود', { colors: 'غير صالح' });
  if (p.salePrice != null && p.price != null && p.salePrice > p.price) throw bad('سعر العرض أكبر من السعر الأصلي', { salePrice: 'أكبر من السعر' });
  p.variants = buildVariants(p, v.variants || (old && old.variants) || []);
  return p;
}
R('POST', '/api/products', 'products', async (ctx) => {
  const v = validate(PRODUCT_F, ctx.body);
  if (db.products.length >= 500) throw bad('وصلت للحد الأقصى للمنتجات');
  const row = productPayload(v, null);
  row.id = nid('products'); row.sort = Math.max(0, ...db.products.map((x) => x.sort || 0)) + 1;
  db.products.push(row);
  log(ctx.user, 'إضافة منتج', row.name);
  publicChanged(); await persist();
  return [201, { row }];
});
R('PATCH', '/api/products/:id', 'products', async (ctx) => {
  const row = db.products.find((x) => x.id === ctx.params.id); if (!row) throw new HttpError(404, 'غير موجود');
  const v = validate(PRODUCT_F, ctx.body, true);
  const next = productPayload(v, row);
  if ('price' in v || 'salePrice' in v) log(ctx.user, 'تعديل سعر', row.name + ': ' + (row.salePrice ?? row.price) + ' ← ' + (next.salePrice ?? next.price));
  else log(ctx.user, 'تعديل منتج', row.name);
  Object.assign(row, next);
  publicChanged(); await persist();
  return [200, { row }];
});
R('DELETE', '/api/products/:id', 'products', async (ctx) => {
  const i = db.products.findIndex((x) => x.id === ctx.params.id); if (i < 0) throw new HttpError(404, 'غير موجود');
  const row = db.products[i];
  db.products.splice(i, 1);
  log(ctx.user, 'حذف منتج', row.name);
  publicChanged(); await persist();
  return [200, { ok: true }];
});
R('POST', '/api/products/:id/stock', anyOf('stock', 'products'), async (ctx) => {
  const p = db.products.find((x) => x.id === ctx.params.id); if (!p) throw new HttpError(404, 'غير موجود');
  const { size, color } = ctx.body;
  const stock = Math.floor(Number(ctx.body.stock));
  if (!isFinite(stock) || stock < 0 || stock > 100000) throw bad('كمية غير صالحة');
  const v = variantOf(p, String(size), String(color)); if (!v) throw bad('الاختيار غير موجود');
  const old = v.stock; v.stock = stock;
  log(ctx.user, 'تعديل مخزون', p.name + ' ' + sizeName(size) + '/' + colorName(color) + ': ' + old + ' ← ' + stock);
  publicChanged(); await persist();
  return [200, { row: { size, color, stock } }];
});
R('POST', '/api/products/:id/duplicate', 'products', async (ctx) => {
  const p = db.products.find((x) => x.id === ctx.params.id); if (!p) throw new HttpError(404, 'غير موجود');
  const row = JSON.parse(JSON.stringify(p));
  row.id = nid('products'); row.name = p.name + ' (نسخة)'; row.sort = Math.max(0, ...db.products.map((x) => x.sort || 0)) + 1;
  row.variants = row.variants.map((v) => ({ ...v, stock: 0 }));
  db.products.push(row);
  log(ctx.user, 'نسخ منتج', p.name);
  publicChanged(); await persist();
  return [201, { row }];
});

/* stock overview */
R('GET', '/api/stock', anyOf('stock', 'products'), () => {
  const rows = [];
  for (const p of db.products) for (const v of p.variants) {
    rows.push({ pid: p.id, name: p.name, image: (p.images || [])[0] || '', size: v.size, sizeName: sizeName(v.size), color: v.color, colorName: colorName(v.color), hex: colorHex(v.color), stock: v.stock, active: p.active });
  }
  return [200, { rows, low: db.settings.lowStock }];
});

/* categories / sizes / colors */
for (const [col, sc] of Object.entries(SCHEMAS)) {
  R('GET', '/api/' + col, sc.perm, () => [200, { rows: db[col].slice().sort((a, b) => a.sort - b.sort) }]);
  R('POST', '/api/' + col, sc.perm, async (ctx) => {
    const v = validate(sc.fields, ctx.body);
    if (db[col].length >= 200) throw bad('وصلت للحد الأقصى');
    const row = Object.assign({ id: nid(col), sort: Math.max(0, ...db[col].map((x) => x.sort || 0)) + 1 }, v);
    db[col].push(row);
    log(ctx.user, 'إضافة ' + sc.label, row[sc.title] || row.id);
    publicChanged(); await persist();
    return [201, { row }];
  });
  R('PATCH', '/api/' + col + '/:id', sc.perm, async (ctx) => {
    const row = db[col].find((x) => x.id === ctx.params.id); if (!row) throw new HttpError(404, 'غير موجود');
    const v = validate(sc.fields, ctx.body, true);
    Object.assign(row, v);
    log(ctx.user, 'تعديل ' + sc.label, row[sc.title] || row.id);
    publicChanged(); await persist();
    return [200, { row }];
  });
  R('DELETE', '/api/' + col + '/:id', sc.perm, async (ctx) => {
    const i = db[col].findIndex((x) => x.id === ctx.params.id); if (i < 0) throw new HttpError(404, 'غير موجود');
    const row = db[col][i];
    if (col === 'categories' && db.products.some((x) => x.cat === row.id)) throw bad('التصنيف فيه منتجات. انقلها أو احذفها الأول');
    if (col === 'sizes' && db.products.some((x) => x.sizes.includes(row.id))) throw bad('المقاس مستخدم في منتجات');
    if (col === 'colors' && db.products.some((x) => x.colors.includes(row.id))) throw bad('اللون مستخدم في منتجات');
    db[col].splice(i, 1);
    log(ctx.user, 'حذف ' + sc.label, row[sc.title] || row.id);
    publicChanged(); await persist();
    return [200, { ok: true }];
  });
  R('POST', '/api/' + col + '/reorder', sc.perm, async (ctx) => {
    const ids = ctx.body.ids; if (!Array.isArray(ids)) throw bad('ترتيب غير صالح');
    ids.forEach((id, n) => { const r = db[col].find((x) => x.id === String(id)); if (r) r.sort = n + 1; });
    publicChanged(); await persist();
    return [200, { ok: true }];
  });
}

/* customers (aggregated from orders) */
R('GET', '/api/customers', anyOf('customers', 'orders', 'reports'), () => {
  const map = new Map();
  for (const o of db.orders) {
    const k = String(o.phone).replace(/\D/g, '').slice(-10) || o.id;
    const c = map.get(k) || { phone: o.phone, email: o.email || '', name: o.name, city: o.city, address: o.address, orders: 0, spent: 0, canceled: 0, first: o.createdAt, last: o.createdAt };
    c.orders++;
    if (o.status === 'canceled' || o.status === 'returned') c.canceled++; else c.spent += o.total;
    if (o.createdAt > c.last) { c.last = o.createdAt; c.name = o.name; c.city = o.city; c.address = o.address; }
    if (o.createdAt < c.first) c.first = o.createdAt;
    if (o.email) c.email = o.email;
    map.set(k, c);
  }
  for (const a of db.customers || []) {
    const k = String(a.phone || '').replace(/\D/g, '').slice(-10);
    const hit = k && map.get(k);
    if (hit) { hit.email = a.email; hit.account = true; continue; }
    const byEmail = [...map.values()].find((x) => x.email === a.email);
    if (byEmail) { byEmail.account = true; continue; }
    map.set('acct:' + a.id, { phone: a.phone || '', email: a.email, name: a.name, city: a.city || '', address: a.address || '', orders: 0, spent: 0, canceled: 0, first: a.createdAt, last: a.createdAt, account: true });
  }
  return [200, { rows: [...map.values()].sort((a, b) => b.spent - a.spent) }];
});
R('GET', '/api/customers/orders', anyOf('customers', 'orders'), (ctx) => {
  const phone = String(ctx.query.get('phone') || '').replace(/\D/g, '').slice(-10);
  return [200, { rows: db.orders.filter((o) => String(o.phone).replace(/\D/g, '').slice(-10) === phone) }];
});

/* reports */
R('GET', '/api/reports', anyOf('reports', 'dashboard'), (ctx) => {
  const from = ctx.query.get('from') || cairoToday().slice(0, 8) + '01';
  const to = ctx.query.get('to') || cairoToday();
  const dayOf = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(iso));
  const rows = db.orders.filter((o) => { const d = dayOf(o.createdAt); return d >= from && d <= to; });
  const paid = rows.filter((o) => o.status !== 'canceled' && o.status !== 'returned');
  const days = [];
  for (let d = new Date(from + 'T12:00:00'); dayOf(d.toISOString()) <= to && days.length < 400; d = new Date(d.getTime() + 864e5)) days.push(dayOf(d.toISOString()));
  const series = days.map((d) => { const list = paid.filter((o) => dayOf(o.createdAt) === d); return { day: d, orders: list.length, total: list.reduce((n, o) => n + o.total, 0) }; });
  const byCat = new Map();
  for (const o of paid) for (const l of o.items) {
    const p = db.products.find((x) => x.id === l.pid);
    const c = db.categories.find((x) => x.id === (p && p.cat));
    const k = c ? c.name : 'غير مصنف';
    byCat.set(k, (byCat.get(k) || 0) + l.price * l.qty);
  }
  const statusCount = {};
  for (const o of rows) statusCount[o.status] = (statusCount[o.status] || 0) + 1;
  const revenue = paid.reduce((n, o) => n + o.total, 0);
  return [200, {
    from, to, currency: db.settings.currency,
    totals: { orders: rows.length, paid: paid.length, revenue, items: paid.reduce((n, o) => n + o.items.reduce((m, l) => m + l.qty, 0), 0), avg: paid.length ? Math.round(revenue / paid.length) : 0, shipping: paid.reduce((n, o) => n + o.shipping, 0) },
    series, top: topProductsRange(paid), byCat: [...byCat.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
    statuses: statusCount, statusLabels: ORDER_STATUS,
    lowStock: db.products.filter((p) => p.active).flatMap((p) => p.variants.filter((v) => v.stock <= db.settings.lowStock).map((v) => ({ name: p.name, sizeName: sizeName(v.size), colorName: colorName(v.color), stock: v.stock }))).slice(0, 40),
  }];
});
function topProductsRange(list) {
  const map = new Map();
  for (const o of list) for (const l of o.items) {
    const cur = map.get(l.pid) || { pid: l.pid, name: l.name, qty: 0, total: 0 };
    cur.qty += l.qty; cur.total += l.price * l.qty; map.set(l.pid, cur);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

/* settings & content */
R('GET', '/api/settings', anyOf('store', 'settings', 'dashboard', 'orders', 'products', 'reports'), () => [200, { settings: db.settings }]);
R('PUT', '/api/settings', 'store', async (ctx) => {
  const v = validate(SETTINGS_F, ctx.body, true);
  Object.assign(db.settings, v);
  log(ctx.user, 'تعديل بيانات المتجر', Object.keys(v).join('، '));
  publicChanged(); await persist();
  return [200, { settings: db.settings }];
});
R('GET', '/api/content', 'content', () => [200, { content: db.content }]);
R('PUT', '/api/content', 'content', async (ctx) => {
  const v = validate(CONTENT_F, ctx.body, true);
  Object.assign(db.content, v);
  log(ctx.user, 'تعديل محتوى الموقع', Object.keys(v).join('، '));
  publicChanged(); await persist();
  return [200, { content: db.content }];
});

/* notifications */
R('GET', '/api/notifications', null, (ctx) => {
  const rows = db.notifications.filter((n) => can(ctx.user, NOTIF_PERM[n.type])).slice(0, 300).map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, ref: n.ref, at: n.at, read: n.read.includes(ctx.user.id) }));
  return [200, { rows, unread: rows.filter((r) => !r.read).length }];
});
R('POST', '/api/notifications/read', null, async (ctx) => {
  const ids = ctx.body.all ? null : (Array.isArray(ctx.body.ids) ? ctx.body.ids.map(String) : []);
  for (const n of db.notifications) if (can(ctx.user, NOTIF_PERM[n.type]) && (!ids || ids.includes(n.id)) && !n.read.includes(ctx.user.id)) n.read.push(ctx.user.id);
  await persist();
  return [200, { ok: true }];
});

/* users */
R('GET', '/api/users', 'users', () => [200, { rows: db.users.map(publicUser), roles: ROLE_PERMS, perms: PERMS }]);
const USER_F = {
  username: { t: 's', req: 1, max: 30, re: /^[a-zA-Z0-9_.-]{3,30}$/, msg: 'حروف إنجليزية وأرقام فقط (3 على الأقل)' },
  name: { t: 's', req: 1, max: 60 }, role: { t: 'enum', values: ['admin', 'orders', 'stock', 'custom'], req: 1 },
  perms: { t: 'arr', len: 20, max: 20 }, active: { t: 'b', def: true },
};
function userPerms(v) {
  if (v.role === 'custom') { if ((v.perms || []).some((p) => !PERMS.includes(p))) throw bad('صلاحية غير صالحة'); return v.perms; }
  return v.role === 'admin' ? [] : ROLE_PERMS[v.role];
}
const adminsLeft = (exceptId) => db.users.filter((u) => u.role === 'admin' && u.active && u.id !== exceptId).length;
R('POST', '/api/users', 'users', async (ctx) => {
  const v = validate(USER_F, ctx.body);
  v.username = v.username.toLowerCase();
  if (db.users.some((u) => u.username === v.username)) throw bad('اسم المستخدم مستخدم', { username: 'مستخدم بالفعل' });
  const pw = String(ctx.body.password || ''); if (pw.length < 8) throw bad('كلمة المرور 8 أحرف على الأقل', { password: 'قصيرة' });
  const u = { id: nid('users'), username: v.username, name: v.name, role: v.role, perms: userPerms(v), active: v.active, pw: hashPw(pw), createdAt: now() };
  db.users.push(u); log(ctx.user, 'إضافة مستخدم', u.username); await persist();
  return [201, { row: publicUser(u) }];
});
R('PATCH', '/api/users/:id', 'users', async (ctx) => {
  const u = db.users.find((x) => x.id === ctx.params.id); if (!u) throw new HttpError(404, 'غير موجود');
  const v = validate(USER_F, ctx.body, true);
  if (v.username) { v.username = v.username.toLowerCase(); if (db.users.some((x) => x.username === v.username && x.id !== u.id)) throw bad('اسم المستخدم مستخدم', { username: 'مستخدم بالفعل' }); }
  const next = Object.assign({}, u, v);
  if (u.role === 'admin' && (next.role !== 'admin' || !next.active) && !adminsLeft(u.id)) throw bad('لازم يفضل مدير نظام واحد فعال على الأقل');
  if (u.id === ctx.user.id && !next.active) throw bad('مينفعش توقف حسابك');
  if ('role' in v || 'perms' in v) next.perms = userPerms(next);
  if (ctx.body.password) { if (String(ctx.body.password).length < 8) throw bad('كلمة المرور 8 أحرف على الأقل', { password: 'قصيرة' }); next.pw = hashPw(String(ctx.body.password)); for (const [h, s] of Object.entries(db.sessions)) if (s.uid === u.id) delete db.sessions[h]; }
  if (!next.active) for (const [h, s] of Object.entries(db.sessions)) if (s.uid === u.id) delete db.sessions[h];
  Object.assign(u, next); log(ctx.user, 'تعديل مستخدم', u.username); await persist();
  return [200, { row: publicUser(u) }];
});
R('DELETE', '/api/users/:id', 'users', async (ctx) => {
  const u = db.users.find((x) => x.id === ctx.params.id); if (!u) throw new HttpError(404, 'غير موجود');
  if (u.id === ctx.user.id) throw bad('مينفعش تحذف حسابك');
  if (u.role === 'admin' && !adminsLeft(u.id)) throw bad('لازم يفضل مدير نظام واحد فعال على الأقل');
  db.users = db.users.filter((x) => x !== u);
  for (const [h, s] of Object.entries(db.sessions)) if (s.uid === u.id) delete db.sessions[h];
  log(ctx.user, 'حذف مستخدم', u.username); await persist();
  return [200, { ok: true }];
});

R('GET', '/api/activity', 'activity', () => [200, { rows: db.activity.slice(0, 1000) }]);
R('GET', '/api/backup', 'users', (ctx) => {
  const { users, sessions, ...rest } = db;
  log(ctx.user, 'تنزيل نسخة احتياطية'); persist();
  return [200, rest, { 'Content-Disposition': 'attachment; filename="elan-backup-' + cairoToday() + '.json"' }];
});

/* image upload */
function sniff(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length > 12 && b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (b.length > 12 && b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  if (b.length > 12 && b.slice(0, 3).toString() === 'GIF') return 'image/gif';
  return null;
}
R('POST', '/api/upload', null, async (ctx) => {
  if (!['products', 'content', 'store', 'catalog'].some((p) => can(ctx.user, p))) throw new HttpError(403, 'غير مسموح');
  limit('up:' + ctx.user.id, 80, 10 * 60e3);
  const buf = await readBody(ctx.req, 5 * 1024 * 1024);
  const mime = sniff(buf); if (!mime) throw bad('الملف لازم يكون صورة JPG أو PNG أو WEBP أو GIF');
  const id = crypto.randomBytes(12).toString('hex');
  await store.putMedia(id, mime, buf);
  log(ctx.user, 'رفع صورة', Math.round(buf.length / 1024) + ' KB');
  await persist();
  return [201, { path: 'media/' + id + '.' + store.EXT[mime] }];
});

/* ---------- dispatcher ---------- */
async function api(req, res, url) {
  const route = routes.find((r) => r.m === req.method && r.re.test(url.pathname));
  if (!route) {
    if (routes.some((r) => r.re.test(url.pathname))) throw new HttpError(405, 'طريقة غير مسموحة');
    throw new HttpError(404, 'غير موجود');
  }
  const user = sessionUser(req);
  if (route.perm !== false) {
    if (!user) throw new HttpError(401, 'سجّل الدخول أولًا');
    if (route.perm && ![].concat(route.perm).some((p) => can(user, p))) throw new HttpError(403, 'ليس لديك صلاحية لهذا الإجراء');
  }
  if (req.method !== 'GET' && req.headers['x-requested-with'] !== 'mg') throw new HttpError(403, 'طلب غير مصرح به');
  const isRaw = url.pathname === '/api/upload';
  const body = req.method === 'GET' || req.method === 'DELETE' || isRaw ? {} : await readJSON(req);
  const params = route.re.exec(url.pathname).groups || {};
  const r = await route.h({ req, res, user, body, params, ip: ipOf(req), query: url.searchParams });
  if (r === null) return;
  send(res, r[0], r[1], r[2]);
}

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/admin') { res.writeHead(301, { Location: '/admin/' }); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const full = path.join(ROOT, p);
  const top = p.split('/')[1] || '';
  if (!full.startsWith(ROOT + path.sep) || ['server', 'node_modules', 'uploads'].includes(top) || top.startsWith('.') || /^(package(-lock)?\.json|render\.yaml|README.*|DEPLOY.*|\.env.*)$/i.test(top)) { res.writeHead(404); return res.end('Not found'); }
  fs.stat(full, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    const ext = path.extname(full).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ['.html', '.js', '.css'].includes(ext) ? 'no-cache' : 'public, max-age=3600' });
    fs.createReadStream(full).pipe(res);
  });
}

async function handler(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'same-origin');
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    const m = /^\/media\/([a-f0-9]{24})\.(jpg|png|webp|gif)$/.exec(url.pathname);
    if (m) {
      const f = await store.getMedia(m[1]);
      if (!f) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable' });
      return res.end(f.buf);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    serveStatic(req, res, url);
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e);
    if (res.headersSent) return res.end();
    const code = e instanceof HttpError ? e.code : 500;
    send(res, code, { error: e instanceof HttpError ? e.message : 'حصل خطأ في السيرفر', fields: e.fields });
  }
}

/* ترحيلات لمرة واحدة على قاعدة بيانات موجودة (بدون حذف: الإخفاء فقط) */
function migrate(d) {
  let changed = false;
  if (!d.customers) { d.customers = []; changed = true; }
  if (!d.seq.customers) { d.seq.customers = 0; changed = true; }
  d.migrations = d.migrations || {};
  if (!d.migrations.menswear) {
    d.migrations.menswear = now(); changed = true;
    const off = new Set(['suits', 'shoes', 'accessories']);
    for (const c of d.categories) if (off.has(c.id)) c.active = false;
    for (const p of d.products) if (off.has(p.cat)) p.active = false;
    const c = d.content, was = { heroImage: 'img/hero.jpg', aboutImage: 'img/about.jpg', lookbookImage: 'img/lookbook.jpg' };
    for (const [k, v] of Object.entries(was)) if (c[k] === v) c[k] = k === 'heroImage' ? 'img/hero-clothing.jpg' : '';
    if (c.heroKicker === 'Winter Collection 2026') c.heroKicker = 'Winter & Summer 2026';
    if (/tailored, everyday menswear/.test(c.aboutText || '')) c.aboutText = 'ELAN is men\'s clothing for winter and summer. Clean cuts, honest fabrics, and pieces made to be worn every day.';
    if (/suits/.test(c.metaDescription || '')) c.metaDescription = 'ELAN: men\'s winter and summer clothing. Shirts, tops and trousers in honest fabrics.';
  }
  return changed;
}

(async () => {
  await store.init();
  db = await store.load();
  if (!db) { db = buildSeed(); await persist(); await store.flush(); console.log('تم إنشاء قاعدة البيانات من بيانات المتجر'); }
  if (migrate(db)) { await persist(); await store.flush(); }
  const srv = http.createServer(handler);
  srv.listen(PORT, () => console.log('ELAN يعمل على http://localhost:' + PORT + '  (التخزين: ' + store.kind() + ')  لوحة التحكم: /admin/'));
  const stop = async () => { await store.flush(); process.exit(0); };
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
})().catch((e) => { console.error('تعذر التشغيل:', e.message); process.exit(1); });
