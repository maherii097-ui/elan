'use strict';
Pages.settings = {
  title: 'الإعدادات',
  async render(root) {
    root.innerHTML = '<div class="grid2"><div class="card"><div class="card-head"><h3>تغيير كلمة المرور</h3></div><form class="form-grid" id="pwForm" novalidate>' +
      '<div class="field full" data-field="current"><label>كلمة المرور الحالية</label><div class="pw"><input name="current" type="password" autocomplete="current-password"><button type="button" class="icon-btn" data-eye>' + icon('eye') + '</button></div><small class="err"></small></div>' +
      '<div class="field full" data-field="next"><label>كلمة المرور الجديدة</label><div class="pw"><input name="next" type="password" autocomplete="new-password"><button type="button" class="icon-btn" data-eye>' + icon('eye') + '</button></div><small class="err"></small></div>' +
      '<div class="field full" data-field="next2"><label>تأكيد كلمة المرور</label><input name="next2" type="password" autocomplete="new-password"><small class="err"></small></div>' +
      '<div class="modal-foot full"><button class="btn" type="submit">حفظ</button></div></form></div>' +
      '<div class="card"><div class="card-head"><h3>النسخ الاحتياطي</h3></div><p class="muted" style="margin-bottom:14px">نزّل نسخة من كل بيانات المتجر (منتجات، طلبات، عملاء، إعدادات) كملف JSON.</p><a class="btn ghost" href="/api/backup">' + icon('download') + ' تنزيل نسخة احتياطية</a>' +
      '<h4 style="margin:22px 0 10px">صوت الإشعارات</h4><label class="switch field-check"><input type="checkbox" id="sndToggle"' + (soundOn() ? ' checked' : '') + '><i></i><span>صوت عند وصول طلب جديد</span></label>' +
      '<h4 style="margin:22px 0 10px">عن اللوحة</h4><p class="muted">إيلان — لوحة تحكم المتجر. النسخة 1.0</p></div></div>';
    bindFields(root);
    $('#sndToggle').onchange = (e) => { localStorage.setItem('mg_sound', e.target.checked ? 'on' : 'off'); toast(e.target.checked ? 'الصوت شغال' : 'الصوت مقفول'); };
    $('#pwForm').onsubmit = async (e) => {
      e.preventDefault(); const f = new FormData(e.target), v = Object.fromEntries(f.entries()); showErrors(e.target, {});
      if (v.next !== v.next2) return showErrors(e.target, { next2: 'غير متطابقة' });
      try { await POST('/me/password', { current: v.current, next: v.next }); toast('تم تغيير كلمة المرور'); e.target.reset(); }
      catch (err) { showErrors(e.target, err.fields || {}); fail(err); }
    };
  },
};
