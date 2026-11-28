'use strict';
Pages.home = {
  title: 'الرئيسية', data: null,
  async render(root) {
    this.root = root;
    const d = await GET('/dashboard'); this.data = d;
    const low = d.lowStock, out = d.outOfStock;
    root.innerHTML =
      (low || out ? '<div class="alert">' + icon('box2') + '<span>' + (out ? '<b>' + num(out) + '</b> منتج خلص من المخزون. ' : '') + (low ? '<b>' + num(low) + '</b> منتج فيه مقاسات قربت تخلص.' : '') + ' <a href="#/stock">راجع المخزون</a></span></div>' : '') +
      '<div class="stats">' +
        '<div class="stat"><div class="stat-ic">' + icon('cart') + '</div><div><small>طلبات النهارده</small><b>' + num(d.today.orders) + '</b></div></div>' +
        '<div class="stat"><div class="stat-ic">' + icon('money') + '</div><div><small>مبيعات النهارده</small><b>' + num(d.today.revenue) + ' <span style="font-size:14px;color:var(--mute)">' + esc(d.currency) + '</span></b></div></div>' +
        '<div class="stat' + (d.pending ? ' hot' : '') + '"><div class="stat-ic">' + icon('clock') + '</div><div><small>طلبات محتاجة تأكيد</small><b>' + num(d.pending) + '</b></div></div>' +
        '<div class="stat"><div class="stat-ic">' + icon('shirt') + '</div><div><small>منتجات نشطة</small><b>' + num(d.products) + '</b></div></div>' +
      '</div>' +
      '<div class="grid2">' +
        '<div class="card"><div class="card-head"><h3>مبيعات آخر 14 يوم</h3><span class="muted">' + num(d.orders14) + ' طلب · ' + num(d.revenue14) + ' ' + esc(d.currency) + '</span></div><div id="dchart"></div></div>' +
        '<div class="card"><div class="card-head"><h3>الأكثر مبيعًا</h3><a class="link" href="#/reports">التقارير</a></div><div id="dtop"></div></div>' +
      '</div>' +
      '<div class="card flush"><div class="card-head" style="padding:16px 20px 0"><h3>آخر الطلبات</h3><a class="link" href="#/orders">كل الطلبات</a></div><div id="drecent"></div></div>' +
      '<div class="card"><div class="card-head"><h3>اختصارات</h3></div><div class="quick">' +
        '<a class="quick-btn" href="#/products">' + icon('plus') + ' منتج جديد</a>' +
        '<a class="quick-btn" href="#/orders">' + icon('cart') + ' الطلبات</a>' +
        '<a class="quick-btn" href="#/stock">' + icon('box2') + ' المخزون</a>' +
        '<a class="quick-btn" href="#/reports">' + icon('chart') + ' التقارير</a>' +
      '</div></div>';

    barChart($('#dchart'), d.series.map((s) => ({ label: s.day.slice(5), value: s.total })), { id: 'd', short: (v) => (v >= 1000 ? Math.round(v / 1000) + 'k' : v), label: 'مبيعات آخر 14 يوم' });
    $('#dtop').innerHTML = d.top.length ? '<ol class="rank">' + d.top.map((p, i) => '<li><span class="rk">' + num(i + 1) + '</span><div><b>' + esc(p.name) + '</b><i style="width:' + Math.max(8, Math.round((p.qty / d.top[0].qty) * 100)) + '%"></i></div><em>' + num(p.qty) + ' قطعة</em></li>').join('') + '</ol>' : '<div class="empty sm"><p>مفيش مبيعات لسه</p></div>';
    dataTable($('#drecent'), {
      cols: [
        { key: 'number', label: 'الطلب', html: (r) => '<b class="gold">#' + esc(r.number) + '</b>' },
        { key: 'name', label: 'العميل', html: (r) => esc(r.name) },
        { key: 'items', label: 'القطع', html: (r) => '<span class="clip">' + esc(r.items.map((l) => l.name + ' ×' + l.qty).join('، ')) + '</span>' },
        { key: 'total', label: 'الإجمالي', html: (r) => money(r.total) },
        { key: 'at', label: 'الوقت', html: (r) => ago(r.createdAt) },
        { key: 'st', label: 'الحالة', html: (r) => badge(r.status) },
      ], rows: d.recent, pageSize: 6, empty: 'مفيش طلبات لسه', emptyIcon: 'cart',
    });
    $('#drecent').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) location.hash = '#/orders?open=' + tr.dataset.id; });
  },
};
