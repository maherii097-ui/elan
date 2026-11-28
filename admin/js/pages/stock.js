'use strict';
Pages.stock = {
  title: 'المخزون', rows: [], q: '', only: '',
  async render(root) {
    this.root = root;
    root.innerHTML = '<div class="toolbar"><div class="search">' + icon('search') + '<input id="sq" placeholder="بحث باسم المنتج" value="' + esc(this.q) + '"></div>' +
      '<div class="seg" id="sseg"><button data-o="" class="on">الكل</button><button data-o="low">قرب يخلص</button><button data-o="out">خلص</button></div>' +
      '<div class="spacer"></div><button class="btn ghost" id="sexp">' + icon('download') + ' تصدير Excel</button></div>' +
      '<p class="note-s">غيّر الكمية واختار "حفظ" جنبها، أو استخدم − و + للتعديل السريع. حد التنبيه: ' + num(st.settings ? st.settings.lowStock : 3) + ' قطع.</p>' +
      '<div class="card flush" id="stable"></div>';
    this.table = dataTable($('#stable'), { cols: this.cols(), rows: [], pageSize: 20, empty: 'مفيش نتايج', emptyIcon: 'box2' });
    $('#sq').oninput = debounce((e) => { this.q = e.target.value; this.apply(); }, 200);
    $$('#sseg button').forEach((b) => b.onclick = () => { this.only = b.dataset.o; $$('#sseg button').forEach((x) => x.classList.toggle('on', x === b)); this.apply(); });
    $('#sexp').onclick = () => exportXls('المخزون-' + todayKey(), [{ title: 'المخزون', head: ['المنتج', 'المقاس', 'اللون', 'الكمية'], rows: this.table.rows.map((r) => [r.name, r.sizeName, r.colorName, r.stock]) }]);
    $('#stable').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-save],[data-step]'); if (!b) return;
      const tr = b.closest('tr'), id = tr.dataset.id;
      const row = this.rows.find((r) => r.id === id); if (!row) return;
      const input = $('input[data-stock]', tr);
      let val = Number(input.value) || 0;
      if (b.dataset.step) val = Math.max(0, val + Number(b.dataset.step));
      input.value = val;
      await this.save(row, val, input);
    });
    await this.refresh();
  },
  key(r) { return r.pid + '|' + r.size + '|' + r.color; },
  cols() {
    return [
      { key: 'name', label: 'المنتج', html: (r) => '<div style="display:flex;gap:10px;align-items:center"><span class="thumb">' + (r.image ? '<img src="' + esc(url(r.image)) + '" alt="">' : icon('shirt')) + '</span><div><b>' + esc(r.name) + '</b>' + (r.active ? '' : '<small class="sub">مخفي</small>') + '</div></div>', sort: (r) => r.name },
      { key: 'sizeName', label: 'المقاس', html: (r) => esc(r.sizeName), sort: (r) => r.sizeName },
      { key: 'colorName', label: 'اللون', html: (r) => '<span class="dot" style="background:' + esc(r.hex) + '"></span>' + esc(r.colorName), sort: (r) => r.colorName },
      { key: 'stock', label: 'الكمية', html: (r) => '<div class="stock-in"><button class="icon-btn sm" data-step="-1" aria-label="تقليل">−</button><input type="number" min="0" data-stock value="' + r.stock + '"><button class="icon-btn sm" data-step="1" aria-label="زيادة">+</button><button class="btn ghost sm" data-save>حفظ</button></div>', sort: (r) => r.stock },
      { key: 'state', label: 'الحالة', html: (r) => r.stock === 0 ? '<span class="st st-canceled">خلص</span>' : r.stock <= (st.settings ? st.settings.lowStock : 3) ? '<span class="st st-preparing">قرب يخلص</span>' : '<span class="st st-delivered">متاح</span>' },
    ];
  },
  async refresh() {
    const r = await GET('/stock'); this.rows = r.rows.map((x) => Object.assign({ id: this.key(x) }, x));
    this.apply();
  },
  apply() {
    const q = this.q.trim().toLowerCase(), lim = st.settings ? st.settings.lowStock : 3;
    this.table.set(this.rows.filter((r) => (!q || r.name.toLowerCase().includes(q)) && (!this.only || (this.only === 'out' ? r.stock === 0 : r.stock <= lim))));
  },
  async save(row, val, input) {
    try { await POST('/products/' + row.pid + '/stock', { size: row.size, color: row.color, stock: val }); row.stock = val; toast(row.name + ' — ' + row.sizeName + '/' + row.colorName + ': ' + num(val)); }
    catch (e) { fail(e); input.value = row.stock; }
  },
};
