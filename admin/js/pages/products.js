'use strict';
Pages.products = {
  title: 'المنتجات', rows: [], cats: [], sizes: [], colors: [], q: '', cat: '',
  async render(root) {
    this.root = root;
    root.innerHTML = '<div class="toolbar"><div class="search">' + icon('search') + '<input id="pq" placeholder="بحث باسم المنتج" value="' + esc(this.q) + '"></div>' +
      '<select id="pcat"><option value="">كل التصنيفات</option></select>' +
      '<div class="spacer"></div><button class="btn" id="pnew">' + icon('plus') + ' منتج جديد</button></div>' +
      '<div class="card flush" id="ptable"></div>';
    this.table = dataTable($('#ptable'), { cols: this.cols(), rows: [], sortKey: 'name', sortDir: 1, pageSize: 12, empty: 'لا توجد منتجات', emptyIcon: 'shirt' });
    $('#pq').oninput = debounce((e) => { this.q = e.target.value; this.apply(); }, 200);
    $('#pcat').onchange = (e) => { this.cat = e.target.value; this.apply(); };
    $('#pnew').onclick = () => this.form(null);
    $('#ptable').addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const id = b.closest('tr').dataset.id, row = this.rows.find((r) => r.id === id);
      if (b.dataset.act === 'edit') this.form(row);
      if (b.dataset.act === 'dup') this.duplicate(row);
      if (b.dataset.act === 'del') this.remove(row);
      if (b.dataset.act === 'toggle') this.toggle(row);
    });
    await this.refresh();
  },
  cols() {
    const P = this;
    return [
      { key: 'name', label: 'المنتج', html: (r) => '<div style="display:flex;gap:10px;align-items:center"><span class="thumb">' + (r.images[0] ? '<img src="' + esc(url(r.images[0])) + '" alt="">' : icon('image')) + '</span><div><b>' + esc(r.name) + '</b><small class="sub">' + num(r.sizes.length) + ' مقاس · ' + num(r.colors.length) + ' لون</small></div></div>', sort: (r) => r.name },
      { key: 'cat', label: 'التصنيف', html: (r) => esc((P.cats.find((c) => c.id === r.cat) || {}).name || '—'), sort: (r) => (P.cats.find((c) => c.id === r.cat) || {}).name || '' },
      { key: 'price', label: 'السعر', html: (r) => r.salePrice != null ? '<b>' + money(r.salePrice) + '</b><small class="sub"><s>' + money(r.price) + '</s></small>' : money(r.price), sort: (r) => r.salePrice ?? r.price ?? 0 },
      { key: 'stock', label: 'المخزون', html: (r) => { const n = r.variants.reduce((a, v) => a + v.stock, 0); const lim = st.settings ? st.settings.lowStock : 3; const low = r.variants.some((v) => v.stock <= lim); return '<span class="' + (n === 0 || low ? 'low' : 'okq') + '">' + num(n) + '</span>'; }, sort: (r) => r.variants.reduce((a, v) => a + v.stock, 0) },
      { key: 'active', label: 'ظاهر', html: (r) => '<button class="tg' + (r.active ? ' on' : '') + '" data-act="toggle" aria-label="إظهار/إخفاء"><i></i></button>' },
      { key: 'acts', label: '', html: (r) => '<div class="row-acts"><button class="icon-btn sm" data-act="edit" aria-label="تعديل">' + icon('edit') + '</button><button class="icon-btn sm" data-act="dup" aria-label="نسخ">' + icon('copy') + '</button><button class="icon-btn sm danger" data-act="del" aria-label="حذف">' + icon('trash') + '</button></div>' },
    ];
  },
  async refresh() {
    const r = await GET('/products');
    this.rows = r.rows; this.cats = r.categories; this.sizes = r.sizes; this.colors = r.colors;
    const sel = $('#pcat'); if (sel) sel.innerHTML = '<option value="">كل التصنيفات</option>' + this.cats.map((c) => '<option value="' + esc(c.id) + '"' + (this.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
    this.apply();
  },
  apply() {
    const q = this.q.trim().toLowerCase();
    this.table.set(this.rows.filter((r) => (!this.cat || r.cat === this.cat) && (!q || r.name.toLowerCase().includes(q))));
  },
  async toggle(row) {
    try { await PATCH('/products/' + row.id, { active: !row.active }); await this.refresh(); }
    catch (e) { fail(e); }
  },
  async duplicate(row) {
    try { await POST('/products/' + row.id + '/duplicate'); await this.refresh(); toast('تم نسخ المنتج — عدّل الاسم والسعر'); }
    catch (e) { fail(e); }
  },
  async remove(row) {
    if (!(await confirmBox('حذف "' + row.name + '" نهائيًا؟', 'حذف', true))) return;
    try { await DEL('/products/' + row.id); await this.refresh(); toast('تم الحذف'); } catch (e) { fail(e); }
  },
  form(row) {
    const isNew = !row, P = this;
    const sizes = row ? row.sizes.slice() : ['s', 'm', 'l', 'xl'];
    const colors = row ? row.colors.slice() : ['black', 'navy'];
    const stockMap = {};
    if (row) row.variants.forEach((v) => { stockMap[v.size + '|' + v.color] = v.stock; });
    const fields = [
      { k: 'name', label: 'اسم المنتج', req: true, max: 90, full: true },
      { k: 'cat', label: 'التصنيف', type: 'select', req: true, opts: this.cats.map((c) => [c.id, c.name]) },
      { k: 'price', label: 'السعر', type: 'number', req: true, min: 0 },
      { k: 'salePrice', label: 'سعر العرض (اختياري)', type: 'number', min: 0, hint: 'لو فاضي يبقى مفيش خصم' },
      { k: 'active', label: 'ظاهر في الموقع', type: 'check' },
      { k: 'featured', label: 'مميز (يظهر في الأكثر طلبًا)', type: 'check' },
      { k: 'desc', label: 'الوصف', type: 'textarea', max: 500, full: true },
      { k: 'details', label: 'التفاصيل (الخامة، العناية...)', type: 'textarea', max: 500, full: true },
      { k: 'images', label: 'الصور', type: 'imgs', full: true, hint: 'أول صورة هي الأساسية' },
      { k: 'sizes', label: 'المقاسات', type: 'checks', opts: this.sizes.map((s) => [s.id, s.name]), full: true },
      { k: 'colors', label: 'الألوان', type: 'checks', opts: this.colors.map((c) => [c.id, c.name]), full: true },
    ];
    formModal({
      title: isNew ? 'منتج جديد' : 'تعديل: ' + row.name,
      fields, values: Object.assign({ active: true }, row || {}, { sizes, colors }),
      submitText: isNew ? 'إضافة المنتج' : 'حفظ',
      size: 'lg',
      onReady: (form) => {
        const box = document.createElement('div'); box.className = 'field full'; box.dataset.field = 'variants';
        box.innerHTML = '<label>المخزون لكل مقاس ولون</label><div class="matrix" id="vmatrix"></div>';
        $('.modal-foot', form).before(box);
        const draw = () => {
          $$('#vmatrix input').forEach((i) => { stockMap[i.dataset.key] = Number(i.value) || 0; });
          const ss = $$('[data-checks="sizes"] input:checked', form).map((i) => i.value);
          const cc = $$('[data-checks="colors"] input:checked', form).map((i) => i.value);
          const m = $('#vmatrix');
          if (!ss.length || !cc.length) { m.innerHTML = '<p class="hint">اختار مقاس ولون الأول.</p>'; return; }
          m.innerHTML = '<div class="matrix-head"><b>' + num(ss.length * cc.length) + ' اختيار</b><span class="hint">الكمية المتاحة لكل مقاس ولون</span></div>' +
            '<table class="var-tbl"><thead><tr><th>اللون</th>' + ss.map((s) => '<th>' + esc((P.sizes.find((x) => x.id === s) || {}).name || s) + '</th>').join('') + '</tr></thead><tbody>' +
            cc.map((c) => { const col = P.colors.find((x) => x.id === c) || {}; return '<tr><td><span class="dot" style="background:' + esc(col.hex || '#999') + '"></span>' + esc(col.name || c) + '</td>' + ss.map((s) => { const k = s + '|' + c; return '<td><input type="number" min="0" step="1" data-key="' + esc(k) + '" value="' + (stockMap[k] || 0) + '"></td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
        };
        draw();
        $$('[data-checks="sizes"] input, [data-checks="colors"] input', form).forEach((i) => i.onchange = draw);
      },
      onSubmit: async (v, m) => {
        const variants = $$('#vmatrix input').map((i) => { const parts = i.dataset.key.split('|'); return { size: parts[0], color: parts[1], stock: Math.max(0, Math.floor(Number(i.value) || 0)) }; });
        const body = Object.assign({}, v, { variants });
        if (isNew) await POST('/products', body); else await PATCH('/products/' + row.id, body);
        m.close(); await this.refresh(); toast(isNew ? 'تمت إضافة المنتج' : 'تم الحفظ');
      },
    });
  },
};
