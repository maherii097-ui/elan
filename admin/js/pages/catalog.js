'use strict';
Pages.catalog = {
  title: 'المقاسات والألوان', sizes: [], colors: [], products: [],
  async render(root) {
    this.root = root;
    root.innerHTML = '<div class="grid2"><div class="card"><div class="card-head"><h3>المقاسات</h3><button class="btn sm" id="sznew">' + icon('plus') + ' مقاس</button></div><div id="szlist"></div></div>' +
      '<div class="card"><div class="card-head"><h3>الألوان</h3><button class="btn sm" id="clnew">' + icon('plus') + ' لون</button></div><div id="cllist"></div></div></div>' +
      '<p class="note-s">المقاسات والألوان دي بتظهر جوه كل منتج عشان تختار منها، وبعدين تحدد المخزون لكل مقاس/لون.</p>';
    $('#sznew').onclick = () => this.form('sizes', null);
    $('#clnew').onclick = () => this.form('colors', null);
    await this.refresh();
  },
  async refresh() {
    const [s, c, p] = await Promise.all([GET('/sizes'), GET('/colors'), GET('/products')]);
    this.sizes = s.rows; this.colors = c.rows; this.products = p.rows;
    this.paint();
  },
  paint() {
    const useS = (id) => this.products.filter((x) => x.sizes.includes(id)).length;
    const useC = (id) => this.products.filter((x) => x.colors.includes(id)).length;
    $('#szlist').innerHTML = this.sizes.length ? '<table class="tbl"><thead><tr><th>المقاس</th><th>مستخدم في</th><th></th></tr></thead><tbody>' +
      this.sizes.map((s) => '<tr data-id="' + esc(s.id) + '"><td><b>' + esc(s.name) + '</b></td><td>' + num(useS(s.id)) + ' منتج</td><td><div class="row-acts"><button class="icon-btn sm" data-a="edit">' + icon('edit') + '</button><button class="icon-btn sm danger" data-a="del">' + icon('trash') + '</button></div></td></tr>').join('') + '</tbody></table>' : '<div class="empty sm"><p>مفيش مقاسات</p></div>';
    $('#cllist').innerHTML = this.colors.length ? '<table class="tbl"><thead><tr><th>اللون</th><th>مستخدم في</th><th></th></tr></thead><tbody>' +
      this.colors.map((c) => '<tr data-id="' + esc(c.id) + '"><td><span class="dot" style="background:' + esc(c.hex) + '"></span><b>' + esc(c.name) + '</b> <small class="muted">' + esc(c.hex) + '</small></td><td>' + num(useC(c.id)) + ' منتج</td><td><div class="row-acts"><button class="icon-btn sm" data-a="edit">' + icon('edit') + '</button><button class="icon-btn sm danger" data-a="del">' + icon('trash') + '</button></div></td></tr>').join('') + '</tbody></table>' : '<div class="empty sm"><p>مفيش ألوان</p></div>';
    $$('#szlist [data-a], #cllist [data-a]').forEach((b) => b.onclick = () => {
      const col = b.closest('#szlist') ? 'sizes' : 'colors';
      const id = b.closest('[data-id]').dataset.id;
      const row = (col === 'sizes' ? this.sizes : this.colors).find((r) => r.id === id);
      if (b.dataset.a === 'edit') this.form(col, row); else this.remove(col, row);
    });
  },
  form(col, row) {
    const isSize = col === 'sizes';
    formModal({
      title: row ? 'تعديل ' + row.name : (isSize ? 'مقاس جديد' : 'لون جديد'),
      fields: isSize ? [{ k: 'name', label: 'المقاس', req: true, max: 20, hint: 'مثال: L أو 42' }]
        : [{ k: 'name', label: 'اسم اللون', req: true, max: 30 }, { k: 'hex', label: 'كود اللون', req: true, max: 7, placeholder: '#1e2a44', hint: 'بصيغة #RRGGBB' }],
      values: row || {},
      onSubmit: async (v, m) => { if (row) await PATCH('/' + col + '/' + row.id, v); else await POST('/' + col, v); m.close(); await this.refresh(); toast('تم الحفظ'); },
    });
  },
  async remove(col, row) {
    if (!(await confirmBox('حذف "' + row.name + '"؟', 'حذف', true))) return;
    try { await DEL('/' + col + '/' + row.id); await this.refresh(); toast('تم الحذف'); } catch (e) { fail(e); }
  },
};
