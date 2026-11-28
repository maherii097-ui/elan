# النشر على Render + Neon (اختياري)

الموقع شغال محليًا من غير أي إعداد: `npm install` ثم `npm start`، وافتح http://localhost:3200 (واجهة المتجر من `index.html` في جذر المشروع)
ولوحة التحكم http://localhost:3200/admin/

## أونلاين

1. ارفع المشروع على GitHub.
2. اعمل قاعدة بيانات مجانية على neon.tech وخذ رابط الاتصال (Connection string).
3. على render.com: New → Web Service → اختار الريبو → Build: `npm install` → Start: `node server/server.js`.
4. في Environment أضف `DATABASE_URL` برابط Neon.
5. بعد النشر افتح `/admin/` واعمل حساب المدير أول مرة.

- من غير `DATABASE_URL` البيانات تتخزن في ملف `server/data/db.json` (مناسب للجهاز المحلي فقط، لأن قرص Render بيتمسح مع كل إعادة تشغيل).
- مع `DATABASE_URL` كل البيانات والصور تتخزن في PostgreSQL.
- خد نسخة احتياطية من: لوحة التحكم → الإعدادات → تنزيل نسخة احتياطية.
