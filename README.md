# FROST — موقع سيرفر ماينكرافت

Node.js بلا أي حزم خارجية (لا حاجة لـ npm install). قاعدة البيانات: ملف `data/db.json` (كتابة ذرّية) + صور في `data/uploads`.

## المتطلبات
Node.js 18 أو أحدث (يفضّل 20+) مع إمكانية تشغيل تطبيق Node (Node.js Selector / Passenger / VPS).

## 1) إعداد Discord OAuth2
1. https://discord.com/developers/applications → New Application.
2. OAuth2 → انسخ **Client ID** و **Client Secret** (لا تشاركهما).
3. OAuth2 → Redirects → أضف: `https://دومينك/auth/callback` (يطابق SITE_URL حرفيًا).

## 2) متغيرات البيئة (من لوحة الاستضافة أو ملف `.env`)
انسخ `.env.example` إلى `.env` واملأه: SITE_URL, DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET, SESSION_SECRET (نص عشوائي طويل).
لا ترفع `.env` لأي مكان عام.

## 3) الرفع والتشغيل
- ارفع كل الملفات (بدون node_modules). ملف البدء: `server.js`، والمجلد الجذر للتطبيق هو مجلد المشروع.
- في cPanel/Plesk Node.js Selector: Application startup file = `server.js`، ثم Run/Restart.
- على VPS: `node server.js` أو `pm2 start server.js --name frost`.
- فعّل HTTPS (SSL) — مطلوب لأمان الجلسات.
- الدومين يجب أن يشير إلى التطبيق (Reverse proxy أو Passenger).

## 4) الخلفية
ضع صورة القلعة باسم `public/assets/castle.jpg` (إن لم توجد تظهر خلفية بنفسجية بديلة).

## 5) لوحة التحكم
`https://دومينك/admin.html` ← الدخول عبر Discord. يُقبل فقط ID = `1454771328921112618` ويُتحقق منه في الخادم (لا اعتماد على الرتب).
المحتوى الجديد يُحفظ "مسودة"؛ استخدم "معاينة قبل النشر" ثم غيّر الحالة إلى "منشور".

## نسخ احتياطي
انسخ مجلد `data/` دوريًا.

## البيانات الحية
حالة السيرفر: api.mcsrvstat.us — Discord: invite API — Kick: kick.com API (قد تحجبه Cloudflare أحيانًا؛ عندها يظهر "غير متاح" ولا تُعرض أرقام مختلقة). الاستضافة يجب أن تسمح بالاتصال الخارجي (outbound).
