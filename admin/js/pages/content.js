'use strict';
Pages.content = {
  title: 'محتوى الموقع',
  async render(root) {
    const r = await GET('/content'); const c = r.content; this.values = c;
    root.innerHTML = '<div class="sec-form" id="cform">' +
      '<div class="card"><div class="card-head"><h3>الواجهة الرئيسية</h3></div><div class="form-grid">' +
        fld('heroImage', 'صورة الواجهة', 'image') + fld('heroKicker', 'سطر فوق العنوان', 'text') +
        fld('heroTitle', 'العنوان الرئيسي', 'text') + fld('heroSub', 'السطر تحت العنوان', 'text') +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>عناوين الأقسام</h3></div><div class="form-grid">' +
        fld('collectionsTitle', 'عنوان قسم الأقسام', 'text') + fld('bestTitle', 'عنوان قسم المنتجات', 'text') + fld('lookbookTitle', 'عنوان اللوك بوك', 'text') +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>عن إيلان</h3></div><div class="form-grid">' +
        fld('aboutTitle', 'العنوان', 'text') + fld('aboutImage', 'صورة القسم', 'image') +
        fld('aboutText', 'النص', 'textarea') +
      '</div></div>' +
      '<div class="card"><div class="card-head"><h3>اللوك بوك والوعود</h3></div><div class="form-grid">' +
        fld('lookbookImage', 'صورة اللوك بوك', 'image') + fld('promiseTitle', 'عنوان الوعد', 'text') +
        fld('promiseText', 'نص الوعد', 'textarea') + fld('footerNote', 'سطر تحت الفوتر', 'text') +
        fld('metaDescription', 'وصف الموقع لمحركات البحث', 'textarea') +
      '</div></div>' +
      '<div class="savebar"><button class="btn" id="csave">حفظ التغييرات</button><span class="muted">التغيير بيظهر في الموقع فورًا.</span></div></div>';
    bindFields(root);
    $('#csave').onclick = () => this.save();
    function fld(k, label, type) {
      const v = c[k] == null ? '' : c[k];
      if (type === 'image') return '<div class="field full" data-field="' + k + '"><label>' + label + '</label>' + fieldHtml({ k, label, type: 'image' }, v) + '</div>';
      if (type === 'textarea') return '<div class="field full" data-field="' + k + '"><label>' + label + '</label><textarea name="' + k + '" rows="3" maxlength="900">' + esc(v) + '</textarea></div>';
      return '<div class="field" data-field="' + k + '"><label>' + label + '</label><input name="' + k + '" maxlength="90" value="' + esc(v) + '"></div>';
    }
  },
  async save() {
    const form = $('#cform'), body = {};
    ['heroKicker', 'heroTitle', 'heroSub', 'collectionsTitle', 'bestTitle', 'lookbookTitle', 'aboutTitle', 'aboutText', 'promiseTitle', 'promiseText', 'footerNote', 'metaDescription'].forEach((k) => { const el = $('[name="' + k + '"]', form); if (el) body[k] = el.value; });
    ['heroImage', 'aboutImage', 'lookbookImage'].forEach((k) => { const el = $('[name="' + k + '"]', form); if (el) body[k] = el.value; });
    const btn = $('#csave'); btn.disabled = true; btn.classList.add('busy');
    try { await PUT('/content', body); toast('تم حفظ محتوى الموقع'); } catch (e) { fail(e); }
    btn.disabled = false; btn.classList.remove('busy');
  },
};
