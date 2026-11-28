'use strict';
Pages.notifications = {
  title: 'الإشعارات',
  async render(root) {
    const r = await GET('/notifications');
    root.innerHTML = '<div class="toolbar"><div class="muted">آخر الإشعارات والتنبيهات.</div><div class="spacer"></div><button class="btn ghost sm" id="nall">تحديد الكل كمقروء</button></div>' +
      '<div class="card flush">' + (r.rows.length ? '<ul class="nlist">' + r.rows.map((n) => '<li class="' + (n.read ? '' : 'unread') + '"><a href="' + (n.type === 'low_stock' ? '#/stock' : '#/orders?open=' + encodeURIComponent(n.ref)) + '">' + icon(n.type === 'low_stock' ? 'box2' : 'cart') + '<div><b>' + esc(n.title) + '</b><small>' + esc(n.body) + '</small></div><time>' + fdt(n.at) + '</time></a></li>').join('') + '</ul>' : '<div class="empty">' + icon('bell') + '<p>مفيش إشعارات</p></div>') + '</div>';
    $('#nall').onclick = async () => { await POST('/notifications/read', { all: true }); await loadNotifs(true); this.render(root); };
  },
};
