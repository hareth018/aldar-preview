# مركز الدار للعلاج الطبيعي — الخادم الحقيقي

موقع الزوار وبوابة المراجعين ونظام الفريق على **خادم واحد وقاعدة بيانات واحدة (SQLite)**، بلا أي مكتبات خارجية.

## المتطلبات
- Node.js **22.13 أو أحدث** (لا حاجة لـ npm install).

## التشغيل السريع على جهازك
```bash
cd aldar-server
SEED_DEMO=1 node server.js     # مع بيانات تجريبية للتجربة
# أو بدون بيانات تجريبية (للإنتاج): node server.js
```
- الموقع: http://localhost:3000
- دخول الفريق: http://localhost:3000/staff
- عند **أول تشغيل** تُنشأ حسابات بكلمات مرور عشوائية في الملف `data/FIRST-RUN-CREDENTIALS.txt` (وتظهر في الشاشة). بدون `SEED_DEMO` ينشأ حساب `admin` فقط. سلّم كل موظف بياناته، **ثم احذف الملف**.
- متغيرات اختيارية: `PORT` (المنفذ)، `DATA_DIR` (مجلد البيانات)، `SEED_DEMO=1`.

## الفصل بين الموقعين
- `الدومين` ← موقع الزوار والمراجعين فقط (لا يحتوي أي واجهة للفريق).
- `staff.الدومين` (أو المسار `/staff`) ← صفحة دخول الفريق فقط.
- الصلاحيات **مفروضة في الخادم**: كل دور يقرأ ويكتب بياناته فقط، وأي طلب مخالف يُرفض مهما حاول المستخدم تعديل المتصفح.

## التركيب على سيرفر (VPS) مع HTTPS
1. ارفع المجلد إلى `/opt/aldar` وثبّت Node 22.
2. خدمة systemd `/etc/systemd/system/aldar.service`:
```
[Unit]
Description=Al-Dar
After=network.target
[Service]
WorkingDirectory=/opt/aldar
ExecStart=/usr/bin/node server.js
Environment=PORT=3000
Restart=always
User=aldar
[Install]
WantedBy=multi-user.target
```
3. Caddy (يصدر شهادة HTTPS تلقائياً) `/etc/caddy/Caddyfile`:
```
aldar.example.bh, staff.aldar.example.bh {
    reverse_proxy localhost:3000
}
```
ووجّه سجلّي DNS للدومين والنطاق الفرعي إلى عنوان السيرفر.

## النسخ الاحتياطي
البيانات كلها في المجلد `data/`. انسخه يومياً خارج السيرفر، مثلاً:
```
0 3 * * * sqlite3 /opt/aldar/data/aldar.sqlite ".backup '/backup/aldar-$(date +\%F).sqlite'"
```
للاسترجاع أوقف الخدمة واستبدل الملف ثم شغّلها.

## ما يحتاج منكم
- اعتماد الخدمات والأسعار والأخصائيين الحقيقيين (من لوحة الإدارة).
- رقم واتساب الرسمي وروابط التواصل (لوحة الإدارة ← المحتوى).
- بدون دفع إلكتروني: الدفع نقداً عند الزيارة ويُسجَّل في النظام.

## تعديل الواجهة
الكود المصدري في `src/`؛ بعد التعديل شغّل `cd src && python3 build.py` لإعادة توليد `public/index.html`.
