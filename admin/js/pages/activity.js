'use strict';
Pages.activity = {
  title: 'سجل النشاطات', rows: [], q: '',
  async render(root) {
    this.root = root;
    root.innerHTML = '<div class="toolbar"><div class="search">' + icon('search') + '<input id="aq" placeholder="بحث في السجل" value="' + esc(this.q) + '"></div><div class="spacer"></div><span class="muted" id="asum"></span></div><div class="card flush" id="atable"></div>';
    this.table = dataTable($('#atable'), {
      cols: [
        { key: 'at', label: 'الوقت', html: (r) => fdt(r.at), sort: (r) => r.at },
        { key: 'user', label: 'المستخدم', html: (r) => esc(r.user) + (r.username ? '<small class="sub">@' + esc(r.username) + '</small>' : ''), sort: (r) => r.user },
        { key: 'action', label: 'الإجراء', html: (r) => esc(r.action) },
        { key: 'detail', label: 'التفاصيل', html: (r) => '<span class="clip">' + esc(r.detail) + '</span>' },
      ], rows: [], sortKey: 'at', sortDir: -1, pageSize: 20, empty: 'مفيش نشاط', emptyIcon: 'history',
    });
    $('#aq').oninput = debounce((e) => { this.q = e.target.value; this.apply(); }, 200);
    await this.refresh();
  },
  async refresh() { const r = await GET('/activity'); this.rows = r.rows; this.apply(); },
  apply() {
    const q = this.q.trim().toLowerCase();
    const list = this.rows.filter((r) => !q || (r.user + ' ' + r.action + ' ' + r.detail).toLowerCase().includes(q));
    this.table.set(list);
    const s = $('#asum'); if (s) s.textContent = num(list.length) + ' حركة';
  },
};
