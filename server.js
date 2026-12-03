'use strict';
// FROST server — zero dependencies, Node >= 18
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
// ---- .env loader ----
try { fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/).forEach(l => {
  const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); }); } catch {}
const E = process.env;
const PORT = +E.PORT || 3000, SITE = (E.SITE_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const OWNER = E.OWNER_DISCORD_ID || '1454771328921112618';
const SECRET = E.SESSION_SECRET || crypto.randomBytes(32).toString('hex'); // random per-boot if unset (sessions reset on restart)
const SECURE = SITE.startsWith('https');
const DATA = path.join(__dirname, 'data'), UP = path.join(DATA, 'uploads'), PUB = path.join(__dirname, 'public');
fs.mkdirSync(UP, { recursive: true });

// ---- Schema (drives both API validation and the admin forms) ----
const T = (k, l, t = 'text') => ({ k, l, t });
const SCHEMA = {
  players:   { label: 'اللاعبون',   f: [T('name','الاسم'), T('rank','الرتبة'), T('image','الصورة','image'), T('desc','الوصف (عربي)','area'), T('desc_en','Description (EN)','area')] },
  streamers: { label: 'الاستريمرز', f: [T('name','الاسم'), T('platform','المنصة (Kick/YouTube/Twitch)'), T('url','رابط القناة'), T('image','الصورة','image'), T('desc','الوصف (عربي)','area'), T('desc_en','Description (EN)','area')] },
  editors:   { label: 'المحررون',   f: [T('name','الاسم'), T('image','الصورة','image'), T('desc','الوصف (عربي)','area'), T('desc_en','Description (EN)','area'), T('works','روابط الأعمال (رابط في كل سطر)','area')] },
  news:      { label: 'الأخبار والإعلانات', f: [T('title','العنوان'), T('title_en','Title (EN)'), T('body','النص','area'), T('body_en','Body (EN)','area'), T('image','الصورة','image'), T('type','النوع (news أو announcement)')] },
  gallery:   { label: 'المعرض',     f: [T('title','العنوان'), T('image','الصورة','image')] },
  rules:     { label: 'القوانين',   f: [T('title','العنوان'), T('title_en','Title (EN)'), T('body','النص','area'), T('body_en','Body (EN)','area')] },
  events:    { label: 'الفعاليات',  f: [T('title','العنوان'), T('title_en','Title (EN)'), T('desc','الوصف','area'), T('desc_en','Description (EN)','area'), T('date','التاريخ والوقت','datetime-local'), T('image','الصورة','image')] },
  faq:       { label: 'الأسئلة الشائعة', f: [T('q','السؤال'), T('q_en','Question (EN)'), T('a','الجواب','area'), T('a_en','Answer (EN)','area')] },
};
const DEF_SETTINGS = {
  serverIp: 'FROSTmc-YB83.aternos.me', serverPort: '42362',
  discordInvite: 'https://discord.gg/MD6Emumje', discordServerId: '1571669267273744437', applyChannelId: '1577860006148186242',
  kickChannel: 'fse5a-10', about_ar: 'FROST مدينة ماينكرافت شتوية يصنع فيها اللاعبون قصتهم بأنفسهم. عدّل هذا النص من لوحة التحكم.',
  about_en: 'FROST is a winter Minecraft city where players write their own story. Edit this text from the dashboard.',
  applyText_ar: 'انضم إلى ديسكورد، ادخل قناة التقديم، وافتح تذكرة عبر بوت التذاكر، ثم أجب عن الأسئلة وانتظر رد الإدارة.',
  applyText_en: 'Join our Discord, go to the apply channel, open a ticket with the ticket bot, answer the questions and wait for staff.',
};

// ---- Storage: JSON file, atomic writes, serialized in-process ----
const DB_FILE = path.join(DATA, 'db.json');
let db;
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { db = {}; }
db.settings = { ...DEF_SETTINGS, ...(db.settings || {}) }; db.log = db.log || []; db.views = db.views || {}; db.seq = db.seq || 0;
for (const c in SCHEMA) db[c] = db[c] || [];
let saveT = null;
function save() { clearTimeout(saveT); saveT = setTimeout(flush, 150); }
function flush() { const tmp = DB_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(db)); fs.renameSync(tmp, DB_FILE); }
process.on('SIGTERM', () => { flush(); process.exit(0); }); process.on('SIGINT', () => { flush(); process.exit(0); });
const logAct = (who, msg) => { db.log.unshift({ t: Date.now(), who, msg }); db.log.length = Math.min(db.log.length, 500); save(); };

// ---- Sessions ----
const b64 = b => Buffer.from(b).toString('base64url');
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const mk = o => { const p = b64(JSON.stringify(o)); return p + '.' + sign(p); };
function ck(s) { if (!s) return null; const [p, g] = s.split('.'); if (!p || !g) return null;
  const a = Buffer.from(sign(p)), b = Buffer.from(g); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const o = JSON.parse(Buffer.from(p, 'base64url')); return o.exp > Date.now() ? o : null; } catch { return null; } }
const cookies = r => Object.fromEntries((r.headers.cookie || '').split(/;\s*/).filter(Boolean).map(c => { const i = c.indexOf('='); return [c.slice(0, i), decodeURIComponent(c.slice(i + 1))]; }));
const setCk = (res, n, v, age) => { const a = res.getHeader('Set-Cookie') || []; res.setHeader('Set-Cookie', [].concat(a, `${n}=${encodeURIComponent(v)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${SECURE ? '; Secure' : ''}`)); };
const session = r => ck(cookies(r).fs);
const isOwner = r => { const s = session(r); return s && s.id === OWNER ? s : null; }; // identity check only — never roles

// ---- helpers ----
const json = (res, code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
const body = (r, max = 6e6) => new Promise((ok, no) => { let n = 0; const ch = []; r.on('data', c => { n += c.length; if (n > max) { no(new Error('big')); r.destroy(); } else ch.push(c); }); r.on('end', () => { try { ok(JSON.parse(Buffer.concat(ch) || '{}')); } catch { no(new Error('json')); } }); });
const clean = v => typeof v === 'string' ? v.slice(0, 5000) : '';
const cache = {};
async function cached(key, ttl, fn) { const c = cache[key]; if (c && Date.now() - c.t < ttl) return c.v; let v; try { v = await fn(); } catch (e) { v = { error: true }; } cache[key] = { t: Date.now(), v }; return v; }
const jf = async (u, h = {}) => { const r = await fetch(u, { headers: { 'User-Agent': 'FROST-Site/1.0', Accept: 'application/json', ...h }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
const rate = {}; const limited = (ip, k, max, ms) => { const key = ip + k, n = Date.now(); const a = (rate[key] = (rate[key] || []).filter(t => n - t < ms)); if (a.length >= max) return true; a.push(n); return false; };

// ---- Live data ----
const mcStatus = () => cached('mc', 30000, async () => {
  const { serverIp: ip, serverPort: p } = db.settings; const d = await jf(`https://api.mcsrvstat.us/3/${encodeURIComponent(ip)}:${encodeURIComponent(p)}`);
  return { online: !!d.online, players: d.players ? d.players.online : 0, max: d.players ? d.players.max : 0, version: d.version || null, motd: d.motd && d.motd.clean ? d.motd.clean.join(' ') : null, at: Date.now() }; });
const discordInfo = () => cached('dc', 120000, async () => {
  const code = (db.settings.discordInvite.match(/(?:gg|invite)\/([\w-]+)/) || [])[1]; const d = await jf(`https://discord.com/api/v10/invites/${code}?with_counts=true`);
  return { name: d.guild && d.guild.name, members: d.approximate_member_count, online: d.approximate_presence_count, at: Date.now() }; });
const kickInfo = () => cached('kick', 30000, async () => {
  const ch = db.settings.kickChannel; const d = await jf(`https://kick.com/api/v2/channels/${encodeURIComponent(ch)}`);
  const ls = d.livestream; return { channel: ch, live: !!ls, title: ls ? ls.session_title : null, viewers: ls ? ls.viewer_count : null, avatar: d.user && d.user.profile_pic, at: Date.now() }; });

// ---- API ----
async function api(req, res, u) {
  const ip = req.socket.remoteAddress, p = u.pathname, m = req.method;
  if (p === '/api/public') {
    const prev = u.searchParams.get('preview') === '1' && isOwner(req); const o = { settings: { ...db.settings }, preview: !!prev };
    for (const c in SCHEMA) o[c] = db[c].filter(i => prev || i.status === 'published').sort((a, b) => (b.order || 0) - (a.order || 0) || b.id - a.id);
    return json(res, 200, o);
  }
  if (p === '/api/status') return json(res, 200, await mcStatus());
  if (p === '/api/discord') return json(res, 200, await discordInfo());
  if (p === '/api/kick') return json(res, 200, await kickInfo());
  if (p === '/api/hit' && m === 'POST') { if (!limited(ip, 'hit', 60, 60000)) { const d = new Date().toISOString().slice(0, 10); db.views[d] = (db.views[d] || 0) + 1; save(); } return json(res, 200, {}); }
  if (p === '/api/me') { const s = session(req); return json(res, 200, s ? { id: s.id, name: s.name, avatar: s.avatar, owner: s.id === OWNER } : {}); }
  if (!p.startsWith('/api/admin')) return json(res, 404, { error: 'not found' });

  // ---- Admin: server-side owner check on EVERY request ----
  const me = isOwner(req); if (!me) return json(res, 403, { error: 'forbidden' });
  if (m !== 'GET' && req.headers['x-frost'] !== '1') return json(res, 403, { error: 'csrf' });
  const parts = p.split('/').slice(3); // after /api/admin
  try {
    if (parts[0] === 'schema') return json(res, 200, SCHEMA);
    if (parts[0] === 'stats') { const c = {}; for (const k in SCHEMA) c[k] = { total: db[k].length, published: db[k].filter(i => i.status === 'published').length };
      return json(res, 200, { counts: c, views: db.views, mc: await mcStatus(), discord: await discordInfo(), kick: await kickInfo() }); }
    if (parts[0] === 'log') return json(res, 200, db.log.slice(0, 200));
    if (parts[0] === 'settings') { if (m === 'GET') return json(res, 200, db.settings);
      const b = await body(req); for (const k in DEF_SETTINGS) if (k in b) db.settings[k] = clean(b[k]).slice(0, 1000); delete cache.mc; delete cache.dc; delete cache.kick; logAct(me.name, 'تحديث إعدادات الموقع'); save(); return json(res, 200, db.settings); }
    if (parts[0] === 'upload' && m === 'POST') {
      const b = await body(req, 5e6); const mt = String(b.data || '').match(/^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/=]+)$/); if (!mt) return json(res, 400, { error: 'invalid image' });
      const buf = Buffer.from(mt[2], 'base64'); if (buf.length > 3.5e6) return json(res, 400, { error: 'max 3MB' });
      const name = crypto.randomBytes(8).toString('hex') + '.' + (mt[1] === 'jpeg' ? 'jpg' : mt[1]); fs.writeFileSync(path.join(UP, name), buf); logAct(me.name, 'رفع صورة ' + name); return json(res, 200, { url: '/uploads/' + name }); }
    const col = parts[0]; if (!SCHEMA[col]) return json(res, 404, { error: 'unknown' });
    const id = +parts[1], arr = db[col];
    if (m === 'GET') return json(res, 200, arr.slice().sort((a, b) => (b.order || 0) - (a.order || 0) || b.id - a.id));
    if (m === 'POST' || m === 'PUT') {
      const b = await body(req); const it = {}; for (const f of SCHEMA[col].f) it[f.k] = clean(b[f.k]);
      if (it.image && !/^(\/uploads\/[\w.]+|https?:\/\/[^\s"'<>]+)$/.test(it.image)) return json(res, 400, { error: 'bad image url' });
      if (it.url && !/^https?:\/\//.test(it.url)) return json(res, 400, { error: 'bad url' });
      it.status = b.status === 'published' ? 'published' : 'draft'; it.order = Math.max(-9999, Math.min(9999, parseInt(b.order) || 0));
      if (m === 'POST') { it.id = ++db.seq; it.created = Date.now(); arr.push(it); logAct(me.name, `إضافة في ${SCHEMA[col].label}: ${it.name || it.title || it.q || it.id}`); }
      else { const i = arr.findIndex(x => x.id === id); if (i < 0) return json(res, 404, { error: 'nf' }); it.id = id; it.created = arr[i].created; arr[i] = it; logAct(me.name, `تعديل في ${SCHEMA[col].label}: ${it.name || it.title || it.q || id}`); }
      save(); return json(res, 200, it);
    }
    if (m === 'DELETE') { const i = arr.findIndex(x => x.id === id); if (i < 0) return json(res, 404, { error: 'nf' }); const [d] = arr.splice(i, 1); logAct(me.name, `حذف من ${SCHEMA[col].label}: ${d.name || d.title || d.q || id}`); save(); return json(res, 200, {}); }
  } catch (e) { return json(res, 400, { error: e.message }); }
  json(res, 405, { error: 'method' });
}

// ---- Discord OAuth2 ----
async function auth(req, res, u) {
  const redirect = SITE + '/auth/callback';
  if (u.pathname === '/auth/login') {
    if (!E.DISCORD_CLIENT_ID || !E.DISCORD_CLIENT_SECRET) { res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Discord OAuth is not configured (DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET).'); }
    const st = crypto.randomBytes(16).toString('hex'); setCk(res, 'st', st, 600);
    res.writeHead(302, { Location: `https://discord.com/oauth2/authorize?client_id=${E.DISCORD_CLIENT_ID}&response_type=code&scope=identify&prompt=none&redirect_uri=${encodeURIComponent(redirect)}&state=${st}` }); return res.end();
  }
  if (u.pathname === '/auth/callback') {
    try {
      if (!u.searchParams.get('code') || u.searchParams.get('state') !== cookies(req).st) throw new Error('state');
      const tk = await fetch('https://discord.com/api/v10/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: E.DISCORD_CLIENT_ID, client_secret: E.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: u.searchParams.get('code'), redirect_uri: redirect }) }).then(r => r.json());
      const usr = await jf('https://discord.com/api/v10/users/@me', { Authorization: 'Bearer ' + tk.access_token });
      if (usr.id !== OWNER) { logAct('system', 'محاولة دخول مرفوضة: ' + usr.id); res.writeHead(302, { Location: '/admin.html?denied=1' }); return res.end(); }
      setCk(res, 'fs', mk({ id: usr.id, name: usr.global_name || usr.username, avatar: usr.avatar ? `https://cdn.discordapp.com/avatars/${usr.id}/${usr.avatar}.png?size=64` : null, exp: Date.now() + 7 * 864e5 }), 7 * 86400);
      logAct(usr.username, 'تسجيل دخول'); res.writeHead(302, { Location: '/admin.html' }); return res.end();
    } catch { res.writeHead(302, { Location: '/admin.html?error=1' }); return res.end(); }
  }
  if (u.pathname === '/auth/logout') { setCk(res, 'fs', '', 0); res.writeHead(302, { Location: '/' }); return res.end(); }
}

// ---- Static ----
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serve(req, res, u) {
  let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
  const base = p.startsWith('/uploads/') ? UP : PUB, rel = p.startsWith('/uploads/') ? p.slice(9) : p;
  const f = path.normalize(path.join(base, rel)); if (!f.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(f, (e, st) => { if (e || !st.isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    const ext = path.extname(f).toLowerCase(); if (!MIME[ext]) { res.writeHead(403); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400', 'Content-Length': st.size }); fs.createReadStream(f).pipe(res); });
}

http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'SAMEORIGIN'); res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-src https://player.kick.com; connect-src 'self'; base-uri 'self'; form-action 'self'");
  if (SECURE) res.setHeader('Strict-Transport-Security', 'max-age=15552000');
  try { const u = new URL(req.url, SITE);
    if (u.pathname.startsWith('/api/')) return await api(req, res, u);
    if (u.pathname.startsWith('/auth/')) return await auth(req, res, u);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    serve(req, res, u);
  } catch (e) { if (!res.headersSent) json(res, 500, { error: 'server' }); }
}).listen(PORT, () => console.log('FROST running on :' + PORT));
