'use strict';
Pages.store = {
  title: 'بيانات المتجر',
  async render(root) {
    const r = await GET('/settings'); const s = r.settings; this.s = s;
    root.innerHTML = '<div class="sec-form" id="sform">' +
      '<div class="card"><div class="card-head"><h3>البيانات الأساسية</h3></div><div class="form-grid">' +
        f('name', 'اسم المتجر', 'text', 'req') + f('nameEn', 'الاسم بالإنجليزي', 'text') +
        f('phone', 'رقم الهاتف', 'tel') + f('whatsapp', 'واتساب (أرقام فقط بالصيغة الدولية)', 'text', '', 'مثال: 2010XXXXXXXX') +
        f('email', 'البريد الإلكتروني', 'text') + f('city', 'المدينة', 'text') +
        f('address', 'العنوان', 'text', 'full') + f('hours', 'مواعيد العمل', 'text', 'full') +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>الشحن والدفع</h3></div><div class="form-grid">' +
        f('currency', 'العملة', 'text', 'req') + f('shippingFee', 'سعر الشحن', 'number') +
        f('freeShippingFrom', 'شحن مجاني فوق', 'number') + f('lowStock', 'حد تنبيه المخزون', 'number') +
        f('announcement', 'شريط أعلى الموقع', 'text', 'full') +
        '<div class="field full"><label class="switch field-check"><input type="checkbox" name="acceptOrders"' + (s.acceptOrders ? ' checked' : '') + '><i></i><span>استقبال الطلبات من الموقع</span></label></div>' +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>السوشيال ميديا</h3></div><div class="form-grid">' +
        f('facebook', 'فيسبوك', 'text', '', 'https://...') + f('instagram', 'إنستجرام', 'text', '', 'https://...') + f('tiktok', 'تيك توك', 'text', '', 'https://...') +
      '</div></div>' +
      '<div class="savebar"><button class="btn" id="ssave">حفظ البيانات</button><span class="muted">البيانات دي بتظهر في الموقع وفي الفواتير.</span></div></div>';
    $('#ssave').onclick = () => this.save();
    function f(k, label, type, extra, ph) {
      const v = s[k] == null ? '' : s[k];
      const ex = extra || '';
      return '<div class="field' + (ex.includes('full') ? ' full' : '') + '" data-field="' + k + '"><label>' + label + (ex.includes('req') ? ' <b class="req">*</b>' : '') + '</label><input name="' + k + '" type="' + (type === 'number' ? 'number' : 'text') + '" value="' + esc(v) + '" placeholder="' + esc(ph || '') + '"></div>';
    }
  },
  async save() {
    const form = $('#sform'), body = {};
    ['name', 'nameEn', 'phone', 'whatsapp', 'email', 'city', 'address', 'hours', 'currency', 'shippingFee', 'freeShippingFrom', 'lowStock', 'announcement', 'facebook', 'instagram', 'tiktok'].forEach((k) => {
      const el = $('[name="' + k + '"]', form); if (!el) return;
      body[k] = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value;
    });
    body.acceptOrders = $('[name="acceptOrders"]', form).checked;
    const btn = $('#ssave'); btn.disabled = true; btn.classList.add('busy');
    try { const r = await PUT('/settings', body); st.settings = r.settings; toast('تم حفظ بيانات المتجر'); } catch (e) { fail(e); }
    btn.disabled = false; btn.classList.remove('busy');
  },
};
