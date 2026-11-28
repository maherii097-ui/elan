'use strict';
Pages.categories = {
  title: 'التصنيفات', rows: [], products: [],
  async render(root) {
    this.root = root;
    root.innerHTML = '<div class="toolbar"><div class="muted">التصنيفات هي أقسام الموقع (بدل، قمصان، أحذية...).</div><div class="spacer"></div><button class="btn" id="cnew">' + icon('plus') + ' تصنيف جديد</button></div><div class="cards-grid" id="cgrid"></div>';
    $('#cnew').onclick = () => this.form(null);
    await this.refresh();
  },
  async refresh() {
    const [c, p] = await Promise.all([GET('/categories'), GET('/products')]);
    this.rows = c.rows; this.products = p.rows;
    this.paint();
  },
  paint() {
    const g = $('#cgrid');
    if (!this.rows.length) { g.innerHTML = '<div class="empty">' + icon('tags') + '<p>مفيش تصنيفات</p></div>'; return; }
    g.innerHTML = this.rows.map((c) => {
      const n = this.products.filter((x) => x.cat === c.id).length;
      return '<article class="ocard" data-id="' + esc(c.id) + '"><div class="oimg" style="height:120px">' + (c.image ? '<img src="' + esc(url(c.image)) + '" alt="">' : icon('tags')) + (c.active ? '' : '<span class="st st-canceled">مخفي</span>') + '</div>' +
        '<div class="obody"><h4>' + esc(c.name) + (c.nameEn ? ' <small class="muted" style="font-size:12px">' + esc(c.nameEn) + '</small>' : '') + '</h4><p>' + num(n) + ' منتج</p>' +
        '<div class="ofoot"><div class="row-acts"><button class="icon-btn sm" data-a="edit" aria-label="تعديل">' + icon('edit') + '</button><button class="icon-btn sm danger" data-a="del" aria-label="حذف">' + icon('trash') + '</button></div><span>' + (c.active ? 'ظاهر' : 'مخفي') + '</span></div></div></article>';
    }).join('');
    $$('#cgrid [data-a]').forEach((b) => b.onclick = () => {
      const id = b.closest('[data-id]').dataset.id, row = this.rows.find((r) => r.id === id);
      if (b.dataset.a === 'edit') this.form(row); else this.remove(row);
    });
  },
  form(row) {
    formModal({
      title: row ? 'تعديل: ' + row.name : 'تصنيف جديد',
      fields: [
        { k: 'name', label: 'الاسم بالعربي', req: true, max: 50 },
        { k: 'nameEn', label: 'الاسم بالإنجليزي', max: 50 },
        { k: 'image', label: 'صورة القسم', type: 'image', full: true },
        { k: 'active', label: 'ظاهر في الموقع', type: 'check' },
      ],
      values: Object.assign({ active: true }, row || {}),
      onSubmit: async (v, m) => { if (row) await PATCH('/categories/' + row.id, v); else await POST('/categories', v); m.close(); await this.refresh(); toast('تم الحفظ'); },
    });
  },
  async remove(row) {
    if (!(await confirmBox('حذف تصنيف "' + row.name + '"؟', 'حذف', true))) return;
    try { await DEL('/categories/' + row.id); await this.refresh(); toast('تم الحذف'); } catch (e) { fail(e); }
  },
};
