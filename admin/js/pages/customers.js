'use strict';
Pages.customers = {
  title: 'العملاء', rows: [], q: '',
  async render(root) {
    this.root = root;
    root.innerHTML = '<div class="toolbar"><div class="search">' + icon('search') + '<input id="cq" placeholder="بحث بالاسم أو الهاتف" value="' + esc(this.q) + '"></div><div class="spacer"></div><span class="muted" id="csum"></span></div><div class="card flush" id="ctable"></div>';
    this.table = dataTable($('#ctable'), { cols: this.cols(), rows: [], sortKey: 'spent', sortDir: -1, pageSize: 15, empty: 'مفيش عملاء لسه', emptyIcon: 'users' });
    $('#cq').oninput = debounce((e) => { this.q = e.target.value; this.apply(); }, 200);
    $('#ctable').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) this.details(this.rows.find((r) => r.phone === tr.dataset.id)); });
    await this.refresh();
  },
  cols() {
    return [
      { key: 'name', label: 'العميل', html: (r) => '<b>' + esc(r.name) + '</b><small class="sub">' + esc(r.city || '') + '</small>', sort: (r) => r.name },
      { key: 'phone', label: 'الهاتف', html: (r) => '<span dir="ltr">' + esc(r.phone) + '</span>' },
      { key: 'orders', label: 'عدد الطلبات', html: (r) => num(r.orders) + (r.canceled ? ' <small class="muted">(' + num(r.canceled) + ' ملغي)</small>' : ''), sort: (r) => r.orders },
      { key: 'spent', label: 'إجمالي الشراء', html: (r) => '<b>' + money(r.spent) + '</b>', sort: (r) => r.spent },
      { key: 'last', label: 'آخر طلب', html: (r) => fdt(r.last), sort: (r) => r.last },
    ];
  },
  async refresh() { const r = await GET('/customers'); this.rows = r.rows; this.apply(); },
  apply() {
    const q = this.q.trim().toLowerCase();
    const list = this.rows.filter((r) => !q || (r.name + ' ' + r.phone).toLowerCase().includes(q));
    this.table.set(list);
    const sum = $('#csum'); if (sum) sum.textContent = num(list.length) + ' عميل · ' + money(list.reduce((n, r) => n + r.spent, 0));
  },
  async details(c) {
    if (!c) return;
    const r = await GET('/customers/orders?phone=' + encodeURIComponent(c.phone));
    const m = openModal(c.name, '<div class="kv"><span>الهاتف</span><b dir="ltr" class="ltr-r">' + esc(c.phone) + '</b><span>المدينة</span><b>' + esc(c.city || '—') + '</b><span>العنوان</span><b>' + esc(c.address || '—') + '</b><span>أول طلب</span><b>' + fd(c.first) + '</b><span>آخر طلب</span><b>' + fd(c.last) + '</b><span>الإجمالي</span><b>' + money(c.spent) + '</b></div>' +
      '<h4>طلباته</h4><table class="tbl mini-t"><thead><tr><th>الطلب</th><th>التاريخ</th><th>القطع</th><th>الإجمالي</th><th>الحالة</th></tr></thead><tbody>' +
      r.rows.map((o) => '<tr><td><b class="gold">#' + esc(o.number) + '</b></td><td>' + fd(o.createdAt) + '</td><td>' + num(o.items.reduce((n, l) => n + l.qty, 0)) + '</td><td>' + money(o.total) + '</td><td>' + badge(o.status) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="modal-foot"><a class="btn ghost" href="https://wa.me/' + esc(String(c.phone).replace(/\D/g, '')) + '" target="_blank" rel="noopener">واتساب</a><button class="btn ghost" data-x>إغلاق</button></div>', { size: 'lg' });
    $('[data-x]', m.el).onclick = m.close;
  },
};
