/* UI building blocks: modal, confirm, form, image field, table, charts, export, print */
'use strict';
function openModal(title, bodyHtml, opts) {
  opts = opts || {};
  const wrap = document.createElement('div'); wrap.className = 'modal-wrap';
  wrap.innerHTML = '<div class="modal ' + (opts.size || '') + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="modal-head"><h3>' + esc(title) + '</h3><button class="icon-btn" data-close aria-label="إغلاق">' + icon('x') + '</button></div><div class="modal-body">' + bodyHtml + '</div></div>';
  const close = () => { wrap.classList.remove('on'); setTimeout(() => wrap.remove(), 250); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('mousedown', (e) => { if (e.target === wrap) close(); });
  $('[data-close]', wrap).onclick = close; document.addEventListener('keydown', onKey);
  $('#modals').appendChild(wrap); requestAnimationFrame(() => wrap.classList.add('on'));
  return { el: wrap, body: $('.modal-body', wrap), close };
}

function confirmBox(msg, okText, danger) {
  return new Promise((res) => {
    const m = openModal('تأكيد', '<p class="confirm-msg">' + esc(msg) + '</p><div class="modal-foot"><button class="btn ' + (danger ? 'danger' : '') + '" data-ok>' + esc(okText || 'تأكيد') + '</button><button class="btn ghost" data-no>إلغاء</button></div>', { size: 'sm' });
    let done = false; const fin = (v) => { if (!done) { done = true; m.close(); res(v); } };
    $('[data-ok]', m.el).onclick = () => fin(true); $('[data-no]', m.el).onclick = () => fin(false);
    $('[data-close]', m.el).addEventListener('click', () => fin(false)); $('[data-ok]', m.el).focus();
  });
}

async function uploadImage(file) {
  if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) throw new ApiError('الملف لازم يكون صورة JPG أو PNG أو WEBP أو GIF');
  if (file.size > 4 * 1024 * 1024) throw new ApiError('حجم الصورة أكبر من 4 ميجا. صغّرها وجرب تاني');
  const r = await api('POST', '/upload', await file.arrayBuffer(), true);
  return r.path;
}

/* field -> html */
function fieldHtml(f, v) {
  const id = 'f_' + f.k, val = v == null ? '' : v;
  let inner;
  switch (f.type) {
    case 'textarea': inner = '<textarea id="' + id + '" name="' + f.k + '" maxlength="' + (f.max || 500) + '" rows="' + (f.rows || 3) + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(val) + '</textarea>'; break;
    case 'select': inner = '<select id="' + id + '" name="' + f.k + '">' + f.opts.map(([a, b]) => '<option value="' + esc(a) + '"' + (String(a) === String(val) ? ' selected' : '') + '>' + esc(b) + '</option>').join('') + '</select>'; break;
    case 'check': return '<label class="switch field-check"><input type="checkbox" name="' + f.k + '"' + (v ? ' checked' : '') + '><i></i><span>' + esc(f.label) + '</span></label>' + (f.hint ? '<small class="hint">' + esc(f.hint) + '</small>' : '');
    case 'image': inner = '<div class="img-field" data-img="' + f.k + '"><div class="img-prev">' + (val ? '<img src="' + esc(url(val)) + '" alt="">' : '<span>' + icon('image') + '<small>لا توجد صورة</small></span>') + '</div><div class="img-btns"><label class="btn ghost sm">' + icon('upload') + ' رفع صورة<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden></label><button type="button" class="btn ghost sm" data-clear' + (val ? '' : ' hidden') + '>إزالة</button></div><input type="hidden" name="' + f.k + '" value="' + esc(val) + '"></div>'; break;
    case 'imgs': {
      const list = Array.isArray(val) ? val : (val ? [val] : []);
      inner = '<div class="imglist" data-imgs="' + f.k + '">' + list.map((p) => '<div class="img-prev" data-src="' + esc(p) + '"><img src="' + esc(url(p)) + '" alt=""><button type="button" class="icon-btn sm danger" data-rmimg aria-label="حذف الصورة" title="حذف الصورة">' + icon('x') + '</button></div>').join('') +
        '<label class="img-prev add" style="cursor:pointer;font-size:24px;color:var(--mute)">+' + icon('upload') + '<input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden></label></div><input type="hidden" name="' + f.k + '" value="' + esc(JSON.stringify(list)) + '">';
      break;
    }
    case 'number': inner = '<input id="' + id + '" name="' + f.k + '" type="number" step="any" min="' + (f.min ?? 0) + '"' + (f.max != null ? ' max="' + f.max + '"' : '') + ' value="' + esc(val) + '" placeholder="' + esc(f.placeholder || '') + '" inputmode="decimal">'; break;
    case 'password': inner = '<div class="pw"><input id="' + id + '" name="' + f.k + '" type="password" autocomplete="new-password" placeholder="' + esc(f.placeholder || '') + '"><button type="button" class="icon-btn" data-eye aria-label="إظهار">' + icon('eye') + '</button></div>'; break;
    case 'checks': inner = '<div class="checks" data-checks="' + f.k + '">' + f.opts.map(([a, b]) => '<label class="chk"><input type="checkbox" value="' + esc(a) + '"' + ((v || []).includes(a) ? ' checked' : '') + '><span>' + esc(b) + '</span></label>').join('') + '</div>'; break;
    default: inner = '<input id="' + id + '" name="' + f.k + '" type="' + (f.type || 'text') + '" maxlength="' + (f.max || 200) + '" value="' + esc(val) + '" placeholder="' + esc(f.placeholder || '') + '"' + (f.ltr ? ' dir="ltr"' : '') + (f.type === 'tel' ? ' inputmode="tel"' : '') + '>';
  }
  return '<div class="field' + (f.full ? ' full' : '') + '" data-field="' + f.k + '"><label for="' + id + '">' + esc(f.label) + (f.req ? ' <b class="req">*</b>' : '') + '</label>' + inner + (f.hint ? '<small class="hint">' + esc(f.hint) + '</small>' : '') + '<small class="err"></small></div>';
}
function bindFields(root) {
  bindImgList(root);
  $$('[data-img]', root).forEach((box) => {
    const hid = $('input[type=hidden]', box), prev = $('.img-prev', box), clr = $('[data-clear]', box), file = $('input[type=file]', box);
    const set = (p) => { hid.value = p; prev.innerHTML = p ? '<img src="' + esc(url(p)) + '" alt="">' : '<span>' + icon('image') + '<small>لا توجد صورة</small></span>'; clr.hidden = !p; };
    file.onchange = async () => { const f = file.files[0]; if (!f) return; prev.classList.add('busy'); try { set(await uploadImage(f)); } catch (e) { fail(e); } prev.classList.remove('busy'); file.value = ''; };
    clr.onclick = () => set('');
  });
  $$('[data-eye]', root).forEach((b) => b.onclick = () => { const i = b.previousElementSibling; i.type = i.type === 'password' ? 'text' : 'password'; b.innerHTML = icon(i.type === 'password' ? 'eye' : 'eyeoff'); });
}
function bindImgList(root) {
  $$('[data-imgs]', root).forEach((box) => {
    const hid = box.parentElement.querySelector('input[type=hidden]');
    const file = $('input[type=file]', box);
    const sync = () => { hid.value = JSON.stringify($$('[data-src]', box).map((d) => d.dataset.src)); };
    const addTile = (src) => {
      const d = document.createElement('div'); d.className = 'img-prev'; d.dataset.src = src;
      d.innerHTML = '<img src="' + esc(url(src)) + '" alt=""><button type="button" class="icon-btn sm danger" data-rmimg aria-label="حذف الصورة" title="حذف الصورة">' + icon('x') + '</button>';
      box.insertBefore(d, file.parentElement); sync();
    };
    file.onchange = async () => {
      const files = [...file.files]; file.value = '';
      for (const f of files) { try { addTile(await uploadImage(f)); } catch (e) { fail(e); } }
    };
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-rmimg]'); if (b) { b.closest('[data-src]').remove(); sync(); } });
  });
}
function readForm(form, fields) {
  const out = {};
  fields.forEach((f) => {
    if (f.type === 'check') out[f.k] = $('[name="' + f.k + '"]', form).checked;
    else if (f.type === 'checks') out[f.k] = $$('[data-checks="' + f.k + '"] input:checked', form).map((i) => i.value);
    else if (f.type === 'imgs') { try { out[f.k] = JSON.parse($('[name="' + f.k + '"]', form).value || '[]'); } catch (e) { out[f.k] = []; } }
    else { const v = $('[name="' + f.k + '"]', form).value; out[f.k] = f.type === 'number' ? (v === '' ? null : Number(v)) : v; }
  });
  return out;
}
function showErrors(form, fields) {
  $$('.field', form).forEach((d) => { d.classList.remove('bad'); $('.err', d).textContent = ''; });
  let first = true;
  Object.entries(fields || {}).forEach(([k, m]) => { const d = $('[data-field="' + k + '"]', form); if (d) { d.classList.add('bad'); $('.err', d).textContent = m; if (first) { first = false; const i = $('input,select,textarea', d); i && i.focus(); } } });
}
/* formModal({title, fields, values, submitText, onSubmit(vals)->Promise, onChange?}) */
function formModal(o) {
  const body = '<form class="form-grid" novalidate>' + o.fields.map((f) => fieldHtml(f, (o.values || {})[f.k])).join('') + '<div class="modal-foot full"><button class="btn" type="submit">' + esc(o.submitText || 'حفظ') + '</button><button type="button" class="btn ghost" data-cancel>إلغاء</button></div></form>';
  const m = openModal(o.title, body, { size: o.size });
  const form = $('form', m.el); bindFields(form);
  $('[data-cancel]', m.el).onclick = m.close;
  if (o.onReady) o.onReady(form, m);
  form.onsubmit = async (e) => {
    e.preventDefault(); const btn = $('[type=submit]', form); btn.disabled = true; btn.classList.add('busy');
    try { await o.onSubmit(readForm(form, o.fields), m); m.close(); }
    catch (err) { if (err.fields && Object.keys(err.fields).length) showErrors(form, err.fields); toast(err.message, 'err'); }
    btn.disabled = false; btn.classList.remove('busy');
  };
  return m;
}

/* sortable, paged table. cols: [{key,label,html(row),sort(row),cls}] */
function dataTable(root, o) {
  let rows = o.rows || [], sortKey = o.sortKey || null, dir = o.sortDir || 1, page = 0; const size = o.pageSize || 15;
  function draw() {
    let list = rows.slice();
    const col = o.cols.find((c) => c.key === sortKey);
    if (col && col.sort) list.sort((a, b) => { const x = col.sort(a), y = col.sort(b); return (x > y ? 1 : x < y ? -1 : 0) * dir; });
    const pages = Math.max(1, Math.ceil(list.length / size)); if (page >= pages) page = pages - 1;
    const slice = list.slice(page * size, page * size + size);
    if (!list.length) { root.innerHTML = '<div class="empty">' + icon(o.emptyIcon || 'box') + '<p>' + esc(o.empty || 'لا توجد بيانات') + '</p></div>'; return; }
    root.innerHTML = '<div class="tbl-wrap"><table class="tbl"><thead><tr>' + o.cols.map((c) => '<th class="' + (c.cls || '') + (c.sort ? ' sortable' : '') + (c.key === sortKey ? ' sorted' : '') + '" data-sort="' + c.key + '">' + esc(c.label) + (c.key === sortKey ? (dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '</tr></thead><tbody>' +
      slice.map((r) => '<tr data-id="' + esc(r.id) + '"' + (o.rowClass ? ' class="' + o.rowClass(r) + '"' : '') + '>' + o.cols.map((c) => '<td class="' + (c.cls || '') + '" data-label="' + esc(c.label) + '">' + c.html(r) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      (pages > 1 ? '<div class="pager"><button class="btn ghost sm" data-pg="-1"' + (page === 0 ? ' disabled' : '') + '>السابق</button><span>' + num(page + 1) + ' / ' + num(pages) + ' (' + num(list.length) + ')</span><button class="btn ghost sm" data-pg="1"' + (page >= pages - 1 ? ' disabled' : '') + '>التالي</button></div>' : '<div class="pager one"><span>' + num(list.length) + ' نتيجة</span></div>');
  }
  root.addEventListener('click', (e) => {
    const th = e.target.closest('th[data-sort]'); if (th) { const c = o.cols.find((x) => x.key === th.dataset.sort); if (c && c.sort) { dir = sortKey === c.key ? -dir : 1; sortKey = c.key; draw(); } return; }
    const pg = e.target.closest('[data-pg]'); if (pg) { page += +pg.dataset.pg; draw(); root.scrollIntoView({ block: 'nearest' }); }
  });
  draw();
  return { set(r) { rows = r; draw(); }, get rows() { return rows; } };
}

/* charts (inline SVG, no libraries) */
function barChart(el, data, o) {
  o = o || {}; const W = 640, H = 240, pl = 12, pb = 34, pt = 18, n = data.length || 1;
  const max = Math.max(1, ...data.map((d) => d.value)); const bw = (W - pl * 2) / n; const step = Math.max(1, Math.ceil(n / 9));
  const bars = data.map((d, i) => {
    const h = Math.max(d.value ? 3 : 0, (d.value / max) * (H - pb - pt)); const x = W - pl - (i + 1) * bw + bw * 0.18, w = bw * 0.64, y = H - pb - h;
    return '<g class="bar"><title>' + esc(d.label + ': ' + (o.fmt ? o.fmt(d.value) : d.value)) + '</title><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="5" fill="url(#g' + (o.id || 'a') + ')"/>' +
      (d.value ? '<text x="' + (x + w / 2) + '" y="' + (y - 5) + '" class="bv">' + esc(o.short ? o.short(d.value) : d.value) + '</text>' : '') + (i % step === 0 ? '<text x="' + (x + w / 2) + '" y="' + (H - 12) + '" class="bl">' + esc(d.label) + '</text>' : '') + '</g>';
  }).join('');
  el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="chart" role="img" aria-label="' + esc(o.label || 'رسم بياني') + '"><defs><linearGradient id="g' + (o.id || 'a') + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cbb08a"/><stop offset="1" stop-color="#8a6c3c"/></linearGradient></defs>' +
    [0.25, .5, .75, 1].map((p) => '<line x1="0" x2="' + W + '" y1="' + (H - pb - p * (H - pb - pt)) + '" y2="' + (H - pb - p * (H - pb - pt)) + '" class="grid"/>').join('') + bars + '</svg>' +
    (data.some((d) => d.value) ? '' : '<div class="chart-empty">لا توجد بيانات في هذه الفترة</div>');
}
function donut(el, data) {
  const total = data.reduce((s, d) => s + d.value, 0), R = 52, C = 2 * Math.PI * R; let off = 0;
  const segs = total ? data.filter((d) => d.value).map((d) => { const len = (d.value / total) * C; const s = '<circle cx="70" cy="70" r="' + R + '" fill="none" stroke="' + d.color + '" stroke-width="18" stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + -off + '" transform="rotate(-90 70 70)"><title>' + esc(d.label + ': ' + d.value) + '</title></circle>'; off += len; return s; }).join('') : '<circle cx="70" cy="70" r="52" fill="none" stroke="rgba(212,162,76,.15)" stroke-width="18"/>';
  el.innerHTML = '<div class="donut"><svg viewBox="0 0 140 140" role="img" aria-label="حالة الطلبات">' + segs + '<text x="70" y="68" class="dn">' + num(total) + '</text><text x="70" y="86" class="dl">طلب</text></svg><ul class="legend">' + data.map((d) => '<li><i style="background:' + d.color + '"></i><span>' + esc(d.label) + '</span><b>' + num(d.value) + '</b></li>').join('') + '</ul></div>';
}

/* export & print */
function download(name, mime, content) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function exportXls(name, sheets) {
  const tbl = sheets.map((s) => '<h3>' + esc(s.title) + '</h3><table border="1"><thead><tr>' + s.head.map((h) => '<th style="background:#d4a24c">' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + s.rows.map((r) => '<tr>' + r.map((c) => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table><br>').join('');
  download(name + '.xls', 'application/vnd.ms-excel;charset=utf-8', '\ufeff<html dir="rtl" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body>' + tbl + '</body></html>');
}
function printHtml(title, bodyHtml) {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'; document.body.appendChild(f);
  const d = f.contentWindow.document; d.open();
  d.write('<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{font-family:Tahoma,Arial,sans-serif;color:#000;padding:18px;font-size:14px}h1,h2{margin:0 0 6px}table{width:100%;border-collapse:collapse;margin:10px 0}th,td{border:1px solid #999;padding:6px 8px;text-align:right}th{background:#eee}.muted{color:#555}.tot{font-size:18px;font-weight:bold}hr{border:0;border-top:1px dashed #777;margin:10px 0}@media print{@page{margin:10mm}}</style></head><body>' + bodyHtml + '</body></html>');
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1500); }, 300);
}
const statusTabs = (map, cur, all) => '<div class="chips">' + [['', all || 'الكل']].concat(Object.entries(map)).map(([k, v]) => '<button class="chip' + (k === cur ? ' on' : '') + '" data-chip="' + k + '">' + esc(v) + '</button>').join('') + '</div>';
