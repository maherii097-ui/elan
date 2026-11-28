/* Core helpers: DOM, API, formatting, icons, toasts, sound */
'use strict';
window.Pages = window.Pages || {};
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ICON = {
  home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  orders: '<path d="M6 3h12l2 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7z"/><path d="M4 7h16M9 11a3 3 0 0 0 6 0"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  menu: '<path d="M7 3v8a2 2 0 0 1-4 0V3M5 3v18M17 3c-2 2-3 5-3 8h3v10"/>',
  tags: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
  store: '<path d="M3 9l2-5h14l2 5M3 9h18M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M5 12v8h14v-8M10 20v-5h4v5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M17 5a3 3 0 0 1 0 6M22 20c0-3-2-5-4-5.5"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2L10 21h4l.6-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
  logout: '<path d="M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M16 8l4 4-4 4M20 12H9"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21a2 2 0 0 0 4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A9 9 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.8M6.5 7.5A17 17 0 0 0 2 12s4 7 10 7a9 9 0 0 0 4-1"/>',
  check: '<path d="M5 12l5 5 9-10"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  upload: '<path d="M12 16V5M7 10l5-5 5 5M4 20h16"/>', link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  menuBars: '<path d="M4 7h16M4 12h16M4 17h16"/>', flame: '<path d="M12 3c2 5-5 6-5 12a5 5 0 0 0 10 0c0-2-1-4-2-5 0 2-1 3-2 3 1-4-1-7-1-10z"/>',
  money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>', cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h3l2.5 11h10L21 8H7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', gift: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8c-2 0-4-1-4-3s3-2 4 3zM12 8c2 0 4-1 4-3s-3-2-4 3z"/>',
  shirt: '<path d="M8 3l4 3 4-3 5 3-2 5h-2v10H7V11H5L3 6z"/>', palette: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="9.5" r="1"/><circle cx="15.5" cy="9.5" r="1"/><circle cx="9" cy="15" r="1"/>', ruler: '<path d="M3 9l6-6 12 12-6 6z"/><path d="M8 8l2 2M11 5l2 2M11 11l2 2M14 8l2 2"/>', box2: '<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>', truck: '<path d="M3 16V6h11v10M14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
};
const icon = (n, cls = '') => '<svg class="ic ' + cls + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICON[n] || '') + '</svg>';

/* ---- formatting ---- */
const st = { user: null, settings: null, perms: [] };
const nf = new Intl.NumberFormat('en-US');
const num = (n) => nf.format(n || 0);
const cur = () => (st.settings && st.settings.currency) || 'ج.م';
const money = (n) => (n == null ? '—' : nf.format(n) + ' ' + cur());
const dFmt = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });
const dOnly = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Cairo' });
const fdt = (iso) => (iso ? dFmt.format(new Date(iso)) : '—');
const fd = (iso) => (iso ? dOnly.format(new Date(iso.length === 10 ? iso + 'T12:00:00' : iso)) : '—');
const dayKey = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(iso));
const todayKey = () => dayKey(new Date().toISOString());
const url = (p) => (!p ? '' : /^(https?:|\/)/.test(p) ? p : '../' + p);
const ago = (iso) => { const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'الآن' : m < 60 ? 'منذ ' + num(m) + ' د' : m < 1440 ? 'منذ ' + num(Math.round(m / 60)) + ' س' : fd(iso); };

/* ---- API ---- */
class ApiError extends Error { constructor(m, code, fields) { super(m); this.code = code; this.fields = fields || {}; } }
async function api(method, path, body, raw) {
  let r;
  try {
    r = await fetch('/api' + path, { method, credentials: 'same-origin', headers: Object.assign({ 'X-Requested-With': 'mg' }, raw ? {} : body !== undefined ? { 'Content-Type': 'application/json' } : {}), body: raw ? body : body !== undefined ? JSON.stringify(body) : undefined });
  } catch (e) { throw new ApiError('مفيش اتصال بالسيرفر. تأكد من الإنترنت وجرب تاني', 0); }
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && !path.startsWith('/auth/')) { window.dispatchEvent(new Event('mg-unauth')); throw new ApiError(j.error || 'انتهت الجلسة', 401); }
  if (!r.ok) throw new ApiError(j.error || 'حصل خطأ', r.status, j.fields);
  return j;
}
const GET = (p) => api('GET', p), POST = (p, b) => api('POST', p, b || {}), PATCH = (p, b) => api('PATCH', p, b), PUT = (p, b) => api('PUT', p, b), DEL = (p) => api('DELETE', p);

/* ---- toasts ---- */
function toast(msg, kind) {
  const t = document.createElement('div'); t.className = 'toast ' + (kind || 'ok'); t.setAttribute('role', 'status');
  t.innerHTML = icon(kind === 'err' ? 'x' : kind === 'info' ? 'bell' : 'check') + '<span>' + esc(msg) + '</span>';
  $('#toasts').appendChild(t); requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 400); }, kind === 'err' ? 5500 : 3200);
}
const fail = (e) => toast(e.message || 'حصل خطأ', 'err');

/* ---- sound (WebAudio, no file needed) ---- */
let actx;
const soundOn = () => localStorage.getItem('mg_sound') !== 'off';
function beep() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    [[880, 0], [1175, .18], [1568, .36]].forEach(([f, t]) => {
      const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, actx.currentTime + t); g.gain.linearRampToValueAtTime(.25, actx.currentTime + t + .02); g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + t + .3);
      o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + t); o.stop(actx.currentTime + t + .32);
    });
  } catch (e) {}
}
const can = (p) => !!st.user && (st.user.role === 'admin' || st.user.perms.includes(p));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const loading = (root, rows) => { root.innerHTML = '<div class="skel-wrap">' + Array.from({ length: rows || 4 }, () => '<div class="skel"></div>').join('') + '</div>'; };
const STATUS_ORDER = { new: 'طلب جديد', confirmed: 'تم التأكيد', preparing: 'قيد التجهيز', shipped: 'تم الشحن', delivered: 'تم التسليم', canceled: 'ملغي', returned: 'مرتجع' };

const badge = (s, map) => '<span class="st st-' + esc(s) + '">' + esc((map || STATUS_ORDER)[s] || s) + '</span>';
