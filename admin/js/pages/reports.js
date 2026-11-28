'use strict';
Pages.reports = {
  title: 'التقارير', range: 'month', from: '', to: '', data: null,
  async render(root) {
    this.root = root;
    const today = todayKey();
    if (!this.from) { const d = new Date(); d.setDate(1); this.from = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d); this.to = today; }
    root.innerHTML = '<div class="card"><div class="range"><div class="seg" id="rseg"><button data-r="today">النهارده</button><button data-r="week">آخر 7 أيام</button><button data-r="month" class="on">الشهر</button><button data-r="d30">آخر 30 يوم</button></div>' +
      '<label class="dt">من <input type="date" id="rf" value="' + this.from + '"></label><label class="dt">إلى <input type="date" id="rt" value="' + this.to + '"></label>' +
      '<div class="spacer"></div><button class="btn ghost sm" id="rexp">' + icon('download') + ' Excel</button><button class="btn ghost sm" id="rprint">' + icon('print') + ' طباعة</button></div></div>' +
      '<div class="stats" id="rstats"></div>' +
      '<div class="grid2"><div class="card"><div class="card-head"><h3>المبيعات يوم بيوم</h3></div><div id="rchart"></div></div><div class="card"><div class="card-head"><h3>حالات الطلبات</h3></div><div id="rdonut"></div></div></div>' +
      '<div class="grid2"><div class="card"><div class="card-head"><h3>الأكثر مبيعًا</h3></div><div id="rtop"></div></div><div class="card"><div class="card-head"><h3>المبيعات حسب القسم</h3></div><div id="rcat"></div></div></div>' +
      '<div class="card"><div class="card-head"><h3>مخزون محتاج متابعة</h3></div><div id="rlow"></div></div>';
    $('#rf').onchange = (e) => { this.from = e.target.value; this.load(); };
    $('#rt').onchange = (e) => { this.to = e.target.value; this.load(); };
    $$('#rseg button').forEach((b) => b.onclick = () => { $$('#rseg button').forEach((x) => x.classList.toggle('on', x === b)); this.quick(b.dataset.r); });
    $('#rexp').onclick = () => this.export();
    $('#rprint').onclick = () => this.print();
    await this.load();
  },
  quick(r) {
    const day = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(Date.now() - n * 864e5));
    if (r === 'today') { this.from = day(0); this.to = day(0); }
    if (r === 'week') { this.from = day(6); this.to = day(0); }
    if (r === 'd30') { this.from = day(29); this.to = day(0); }
    if (r === 'month') { const d = new Date(); d.setDate(1); this.from = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d); this.to = day(0); }
    $('#rf').value = this.from; $('#rt').value = this.to; this.load();
  },
  async load() {
    const d = await GET('/reports?from=' + this.from + '&to=' + this.to); this.data = d;
    const t = d.totals;
    $('#rstats').innerHTML =
      '<div class="stat"><div class="stat-ic">' + icon('money') + '</div><div><small>المبيعات</small><b>' + num(t.revenue) + ' <span style="font-size:13px;color:var(--mute)">' + esc(d.currency) + '</span></b></div></div>' +
      '<div class="stat"><div class="stat-ic">' + icon('cart') + '</div><div><small>الطلبات</small><b>' + num(t.paid) + '<span style="font-size:13px;color:var(--mute)"> / ' + num(t.orders) + '</span></b></div></div>' +
      '<div class="stat"><div class="stat-ic">' + icon('box2') + '</div><div><small>القطع المباعة</small><b>' + num(t.items) + '</b></div></div>' +
      '<div class="stat"><div class="stat-ic">' + icon('chart') + '</div><div><small>متوسط الطلب</small><b>' + num(t.avg) + '</b></div></div>';
    barChart($('#rchart'), d.series.map((s) => ({ label: s.day.slice(5), value: s.total })), { id: 'r', short: (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v), label: 'المبيعات' });
    const colors = { new: '#a98a55', confirmed: '#3f7f97', preparing: '#b8862f', shipped: '#5a6ba8', delivered: '#3f8a63', canceled: '#b4443a', returned: '#8a5a5a' };
    const dd = Object.entries(d.statuses).map(([k, v]) => ({ label: d.statusLabels[k] || k, value: v, color: colors[k] || '#999' }));
    donut($('#rdonut'), dd.length ? dd : [{ label: 'مفيش طلبات', value: 0, color: '#ddd' }]);
    $('#rtop').innerHTML = d.top.length ? '<table class="tbl"><thead><tr><th>المنتج</th><th>القطع</th><th>الإجمالي</th></tr></thead><tbody>' + d.top.slice(0, 10).map((p) => '<tr><td>' + esc(p.name) + '</td><td>' + num(p.qty) + '</td><td><b>' + money(p.total) + '</b></td></tr>').join('') + '</tbody></table>' : '<div class="empty sm"><p>مفيش مبيعات في الفترة دي</p></div>';
    $('#rcat').innerHTML = d.byCat.length ? '<ol class="rank">' + d.byCat.map((c, i) => '<li><span class="rk">' + num(i + 1) + '</span><div><b>' + esc(c.label) + '</b><i style="width:' + Math.max(6, Math.round((c.value / d.byCat[0].value) * 100)) + '%"></i></div><em>' + money(c.value) + '</em></li>').join('') + '</ol>' : '<div class="empty sm"><p>مفيش بيانات</p></div>';
    $('#rlow').innerHTML = d.lowStock.length ? '<table class="tbl"><thead><tr><th>المنتج</th><th>المقاس/اللون</th><th>المتبقي</th></tr></thead><tbody>' + d.lowStock.map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.sizeName) + ' · ' + esc(x.colorName) + '</td><td class="' + (x.stock === 0 ? 'low' : '') + '">' + num(x.stock) + '</td></tr>').join('') + '</tbody></table>' : '<div class="empty sm"><p>كل حاجة متوفرة</p></div>';
  },
  export() {
    const d = this.data;
    exportXls('تقرير-' + this.from + '_' + this.to, [
      { title: 'الإجماليات', head: ['البند', 'القيمة'], rows: [['المبيعات', d.totals.revenue], ['الطلبات', d.totals.paid], ['القطع', d.totals.items], ['متوسط الطلب', d.totals.avg], ['الشحن', d.totals.shipping]] },
      { title: 'يوم بيوم', head: ['التاريخ', 'الطلبات', 'المبيعات'], rows: d.series.map((s) => [s.day, s.orders, s.total]) },
      { title: 'الأكثر مبيعًا', head: ['المنتج', 'القطع', 'الإجمالي'], rows: d.top.map((p) => [p.name, p.qty, p.total]) },
      { title: 'حسب القسم', head: ['القسم', 'المبيعات'], rows: d.byCat.map((c) => [c.label, c.value]) },
    ]);
  },
  print() {
    const d = this.data, s = st.settings || {};
    printHtml('تقرير', '<h2>' + esc(s.name || 'إيلان') + '</h2><div class="muted">من ' + this.from + ' إلى ' + this.to + '</div><hr><table><tr><th>المبيعات</th><th>الطلبات</th><th>القطع</th><th>متوسط الطلب</th></tr><tr><td>' + d.totals.revenue + '</td><td>' + d.totals.paid + '</td><td>' + d.totals.items + '</td><td>' + d.totals.avg + '</td></tr></table>' +
      '<h3>الأكثر مبيعًا</h3><table><tr><th>المنتج</th><th>القطع</th><th>الإجمالي</th></tr>' + d.top.map((p) => '<tr><td>' + esc(p.name) + '</td><td>' + p.qty + '</td><td>' + p.total + '</td></tr>').join('') + '</table>');
  },
};
