'use strict';
const PERM_LABEL = { dashboard: 'الرئيسية', orders: 'الطلبات', products: 'المنتجات', stock: 'المخزون', catalog: 'التصنيفات والمقاسات', customers: 'العملاء', content: 'محتوى الموقع', store: 'بيانات المتجر', reports: 'التقارير', users: 'المستخدمون', activity: 'سجل النشاطات', settings: 'الإعدادات' };
Pages.users = {
  title: 'المستخدمون والصلاحيات', rows: [], roles: {},
  async render(root) {
    this.root = root;
    root.innerHTML = '<div class="toolbar"><div class="muted">كل مستخدم بيشوف بس الصفحات المسموح له بيها.</div><div class="spacer"></div><button class="btn" id="unew">' + icon('plus') + ' مستخدم جديد</button></div><div class="card flush" id="utable"></div>';
    $('#unew').onclick = () => this.form(null);
    $('#utable').addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const row = this.rows.find((r) => r.id === b.closest('tr').dataset.id);
      if (b.dataset.a === 'edit') this.form(row); else this.remove(row);
    });
    await this.refresh();
  },
  async refresh() {
    const r = await GET('/users'); this.rows = r.rows; this.roles = r.roles; this.perms = r.perms;
    dataTable($('#utable'), {
      cols: [
        { key: 'name', label: 'الاسم', html: (r) => '<b>' + esc(r.name) + '</b><small class="sub">@' + esc(r.username) + '</small>', sort: (r) => r.name },
        { key: 'role', label: 'الدور', html: (r) => esc({ admin: 'مدير النظام', orders: 'موظف طلبات', stock: 'موظف مخزون', custom: 'صلاحيات مخصصة' }[r.role] || r.role) },
        { key: 'perms', label: 'الصلاحيات', html: (r) => r.role === 'admin' ? '<span class="muted">كل الصفحات</span>' : '<span class="clip">' + esc(r.perms.map((p) => PERM_LABEL[p] || p).join('، ')) + '</span>' },
        { key: 'active', label: 'الحالة', html: (r) => r.active ? '<span class="st st-delivered">فعال</span>' : '<span class="st st-canceled">موقوف</span>' },
        { key: 'last', label: 'آخر دخول', html: (r) => r.lastLogin ? fdt(r.lastLogin) : '—' },
        { key: 'acts', label: '', html: (r) => '<div class="row-acts"><button class="icon-btn sm" data-a="edit">' + icon('edit') + '</button><button class="icon-btn sm danger" data-a="del">' + icon('trash') + '</button></div>' },
      ], rows: this.rows, pageSize: 20, empty: 'مفيش مستخدمين', emptyIcon: 'users',
    });
  },
  form(row) {
    const isNew = !row;
    formModal({
      title: isNew ? 'مستخدم جديد' : 'تعديل: ' + row.name,
      fields: [
        { k: 'name', label: 'الاسم', req: true, max: 60 },
        { k: 'username', label: 'اسم المستخدم', req: true, max: 30, ltr: true },
        { k: 'role', label: 'الدور', type: 'select', req: true, opts: [['admin', 'مدير النظام'], ['orders', 'موظف طلبات'], ['stock', 'موظف مخزون'], ['custom', 'صلاحيات مخصصة']] },
        { k: 'password', label: isNew ? 'كلمة المرور' : 'كلمة مرور جديدة (اختياري)', type: 'password', req: isNew, max: 100 },
        { k: 'perms', label: 'الصلاحيات (للمخصصة فقط)', type: 'checks', opts: this.perms.map((p) => [p, PERM_LABEL[p] || p]), full: true },
        { k: 'active', label: 'فعال', type: 'check' },
      ],
      values: Object.assign({ active: true, role: 'orders' }, row || {}),
      onSubmit: async (v, m) => {
        if (!v.password) delete v.password;
        if (isNew) await POST('/users', v); else await PATCH('/users/' + row.id, v);
        m.close(); await this.refresh(); toast('تم الحفظ');
      },
    });
  },
  async remove(row) {
    if (!(await confirmBox('حذف المستخدم "' + row.name + '"؟', 'حذف', true))) return;
    try { await DEL('/users/' + row.id); await this.refresh(); toast('تم الحذف'); } catch (e) { fail(e); }
  },
};
