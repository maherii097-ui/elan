'use strict';
Pages.orders = {
  title: 'الطلبات',
  filters: { q: '', status: '', from: '', to: '' }, rows: [],
  async render(root, ctx) {
    this.root = root; this.open = ctx.q.get('open');
    root.innerHTML = '<div class="toolbar"><div class="search">' + icon('search') + '<input id="oq" placeholder="بحث برقم الطلب أو اسم العميل أو الهاتف" value="' + esc(this.filters.q) + '"></div>' +
      '<label class="dt">من <input type="date" id="of" value="' + this.filters.from + '"></label><label class="dt">إلى <input type="date" id="ot" value="' + this.filters.to + '"></label><button class="btn ghost sm" id="oreset">مسح الفلاتر</button></div>' +
      '<div id="ochips"></div><div class="card flush" id="otable"></div>';
    this.table = dataTable($('#otable'), { cols: this.cols(), rows: [], sortKey: 'at', sortDir: -1, pageSize: 12, empty: 'لا توجد طلبات مطابقة', emptyIcon: 'cart', rowClass: (r) => (r.status === 'new' ? 'row-new' : '') });
    $('#oq').oninput = debounce((e) => { this.filters.q = e.target.value; this.apply(); }, 200);
    $('#of').onchange = (e) => { this.filters.from = e.target.value; this.apply(); }; $('#ot').onchange = (e) => { this.filters.to = e.target.value; this.apply(); };
    $('#oreset').onclick = () => { this.filters = { q: '', status: '', from: '', to: '' }; this.render(root, { q: new URLSearchParams() }); };
    $('#otable').addEventListener('click', (e) => { const r = e.target.closest('tr[data-id]'); if (!r || e.target.closest('select,button,a')) return; this.details(r.dataset.id); });
    $('#otable').addEventListener('change', (e) => { const s = e.target.closest('select[data-st]'); if (s) this.setStatus(s.closest('tr').dataset.id, s.value); });
    await this.refresh();
    if (this.open) { this.details(this.open); history.replaceState(null, '', '#/orders'); }
  },
  cols() {
    return [
      { key: 'number', label: 'رقم الطلب', html: (r) => '<b class="gold">#' + esc(r.number) + '</b>', sort: (r) => +r.number },
      { key: 'name', label: 'العميل', html: (r) => esc(r.name) + '<small class="sub">' + esc(r.city || '') + '</small>', sort: (r) => r.name },
      { key: 'phone', label: 'الهاتف', html: (r) => '<span dir="ltr">' + esc(r.phone) + '</span>' },
      { key: 'items', label: 'القطع', html: (r) => '<span class="clip">' + esc(r.items.map((l) => l.name + ' ×' + l.qty).join('، ')) + '</span>' },
      { key: 'total', label: 'الإجمالي', html: (r) => money(r.total), sort: (r) => r.total || 0 },
      { key: 'at', label: 'التاريخ', html: (r) => fdt(r.createdAt), sort: (r) => r.createdAt },
      { key: 'st', label: 'الحالة', html: (r) => '<select data-st class="st-sel st-' + r.status + '" aria-label="تغيير الحالة">' + Object.entries(STATUS_ORDER).map(([k, v]) => '<option value="' + k + '"' + (k === r.status ? ' selected' : '') + '>' + v + '</option>').join('') + '</select>' },
    ];
  },
  async refresh() {
    const r = await GET('/orders'); this.rows = r.rows;
    $('#ochips').innerHTML = statusTabs(STATUS_ORDER, this.filters.status, 'كل الحالات');
    $$('#ochips [data-chip]').forEach((b) => b.onclick = () => { this.filters.status = b.dataset.chip; $$('#ochips .chip').forEach((c) => c.classList.toggle('on', c === b)); this.apply(); });
    this.apply();
  },
  apply() {
    const f = this.filters, q = f.q.trim().toLowerCase();
    this.table.set(this.rows.filter((r) => (!f.status || r.status === f.status) && (!q || ('#' + r.number + ' ' + r.name + ' ' + r.phone).toLowerCase().includes(q)) && (!f.from || dayKey(r.createdAt) >= f.from) && (!f.to || dayKey(r.createdAt) <= f.to)));
  },
  async setStatus(id, status) {
    try { const r = await PATCH('/orders/' + id + '/status', { status }); const i = this.rows.findIndex((x) => x.id === id); if (i >= 0) this.rows[i] = r.row; this.apply(); toast('الطلب #' + r.row.number + ' بقى "' + STATUS_ORDER[status] + '"'); }
    catch (e) { fail(e); this.apply(); }
  },
  details(id) {
    const o = this.rows.find((x) => x.id === id); if (!o) return toast('الطلب غير موجود', 'err');
    const m = openModal('الطلب #' + o.number, '<div class="detail"><div class="kv"><span>العميل</span><b>' + esc(o.name) + '</b><span>الهاتف</span><b dir="ltr" class="ltr-r">' + esc(o.phone) + '</b><span>العنوان</span><b>' + esc(o.address) + (o.city ? ' — ' + esc(o.city) : '') + '</b><span>الوقت</span><b>' + fdt(o.createdAt) + '</b><span>الحالة</span><b>' + badge(o.status) + '</b><span>الدفع</span><b>عند الاستلام</b></div>' +
      '<table class="tbl mini-t"><thead><tr><th>القطعة</th><th>المقاس / اللون</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>' + o.items.map((l) => '<tr><td>' + esc(l.name) + '</td><td>' + esc(l.sizeName) + ' · ' + esc(l.colorName) + '</td><td>' + num(l.qty) + '</td><td>' + money(l.price) + '</td><td>' + money(l.price * l.qty) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="total">الإجمالي الفرعي: <b>' + money(o.subtotal) + '</b></div><div class="total" style="font-size:14px">الشحن: <b style="font-size:16px">' + (o.shipping ? money(o.shipping) : 'مجاني') + '</b></div><div class="total">الإجمالي: <b>' + money(o.total) + '</b></div>' +
      (o.note ? '<div class="note-box"><b>ملاحظات العميل:</b> ' + esc(o.note) + '</div>' : '') +
      '<h4>تغيير الحالة</h4><div class="status-btns">' + Object.entries(STATUS_ORDER).map(([k, v]) => '<button class="btn sm ' + (k === o.status ? '' : 'ghost') + (['canceled', 'returned'].includes(k) ? ' danger' : '') + '" data-s="' + k + '"' + (k === o.status ? ' disabled' : '') + '>' + v + '</button>').join('') + '</div>' +
      '<h4>سجل الحالة</h4><ul class="hist">' + o.history.slice().reverse().map((h) => '<li>' + badge(h.status) + '<span>' + fdt(h.at) + ' · ' + esc(h.by) + '</span></li>').join('') + '</ul>' +
      '<div class="modal-foot"><button class="btn" data-print>' + icon('print') + ' طباعة الفاتورة</button><button class="btn ghost" data-edit>' + icon('edit') + ' تعديل البيانات</button><button class="btn danger" data-del>' + icon('trash') + ' حذف</button></div></div>', { size: 'lg' });
    $('[data-print]', m.el).onclick = () => this.print(o);
    $$('[data-s]', m.el).forEach((b) => b.onclick = async () => { await this.setStatus(o.id, b.dataset.s); m.close(); this.details(id); });
    $('[data-edit]', m.el).onclick = () => { m.close(); this.edit(o); };
    $('[data-del]', m.el).onclick = async () => { if (!(await confirmBox('حذف الطلب #' + o.number + ' نهائيًا؟', 'حذف', true))) return; try { await DEL('/orders/' + o.id); m.close(); await this.refresh(); toast('تم حذف الطلب'); } catch (e) { fail(e); } };
  },
  edit(o) {
    formModal({
      title: 'تعديل بيانات الطلب #' + o.number,
      fields: [
        { k: 'name', label: 'اسم العميل', req: true, max: 60 },
        { k: 'phone', label: 'الهاتف', req: true, type: 'tel', max: 20 },
        { k: 'city', label: 'المدينة', max: 60 },
        { k: 'address', label: 'العنوان', req: true, max: 250, full: true },
        { k: 'note', label: 'ملاحظات', type: 'textarea', max: 300, full: true },
      ],
      values: o,
      onSubmit: async (v, m) => { await PATCH('/orders/' + o.id, v); m.close(); await this.refresh(); this.details(o.id); toast('تم التعديل'); },
    });
  },
  print(o) {
    const s = st.settings || {};
    printHtml('فاتورة #' + o.number, '<h2>' + esc(s.name || 'إيلان') + '</h2><div class="muted">' + esc(s.phone || '') + ' — ' + esc(s.address || '') + '</div><hr><h1>فاتورة #' + esc(o.number) + '</h1><div>' + fdt(o.createdAt) + '</div><hr><div><b>العميل:</b> ' + esc(o.name) + '</div><div><b>الهاتف:</b> ' + esc(o.phone) + '</div><div><b>العنوان:</b> ' + esc(o.address) + (o.city ? ' — ' + esc(o.city) : '') + '</div><table><tr><th>القطعة</th><th>المقاس/اللون</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>' +
      o.items.map((l) => '<tr><td>' + esc(l.name) + '</td><td>' + esc(l.sizeName) + ' · ' + esc(l.colorName) + '</td><td>' + l.qty + '</td><td>' + l.price + '</td><td>' + l.price * l.qty + '</td></tr>').join('') + '</table>' +
      '<div>الشحن: ' + (o.shipping || 0) + ' ' + esc(cur()) + '</div><div class="tot">الإجمالي: ' + (o.total || 0) + ' ' + esc(cur()) + '</div><div class="muted">الدفع عند الاستلام</div>' + (o.note ? '<hr><div><b>ملاحظات:</b> ' + esc(o.note) + '</div>' : '') + '<hr><div class="muted">الحالة: ' + esc(STATUS_ORDER[o.status]) + '</div>');
  },
};
