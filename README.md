# FROST على Vercel

## 1) ارفع المشروع على GitHub
ارفع محتويات المجلد (server.js, package.json, vercel.json, مجلد api, مجلد public, .gitignore, .env.example, README.md). لا ترفع .env ولا data.
تأكد أن `api/[...all].js` رُفع (الاسم فيه أقواس).

## 2) أنشئ قاعدة البيانات (Upstash Redis)
Vercel → مشروعك → Storage (أو Marketplace) → Upstash → Redis → Create (الخطة المجانية) → اربطه بالمشروع.
يضيف تلقائيًا KV_REST_API_URL و KV_REST_API_TOKEN.

## 3) Environment Variables (Project → Settings → Environment Variables)
- SITE_URL = https://frost-green-theta.vercel.app   (رابطك بالضبط، بدون / في الآخر)
- DISCORD_CLIENT_ID
- DISCORD_CLIENT_SECRET
- SESSION_SECRET = نص عشوائي طويل (node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
- OWNER_DISCORD_ID = 1454771328921112618

## 4) Discord Developers → OAuth2 → Redirects
https://frost-green-theta.vercel.app/auth/callback

## 5) Redeploy
Deployments → ... → Redeploy (لازم بعد إضافة المتغيرات).

## 6) الخلفية
ضع public/assets/castle.jpg وارفعها لـ GitHub.

لوحة التحكم: /admin.html
