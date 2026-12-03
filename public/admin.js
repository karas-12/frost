'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('show'); setTimeout(() => e.classList.remove('show'), 2000); };
const call = async (m, u, b) => { const r = await fetch(u, { method: m, headers: { 'Content-Type': 'application/json', 'X-Frost': '1' }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || r.status); return j; };
let S = {}, me = null, tab = 'dashboard';
const root = $('#root');
async function init() {
  me = await fetch('/api/me').then(r => r.json());
  if (!me.owner) { const q = location.search; root.innerHTML = `<div class="glass login"><img src="/assets/logo.svg" width="80" alt=""><h2 class="t">FROST Admin</h2>${q.includes('denied') ? '<p style="color:#f87171">هذا الحساب ليس المالك. الدخول مرفوض.</p>' : q.includes('error') ? '<p style="color:#f87171">فشل تسجيل الدخول.</p>' : me.id ? '<p style="color:#f87171">هذا الحساب ليس المالك.</p>' : ''}<p class="sub">للمالك فقط</p><a class="btn" href="/auth/login">تسجيل الدخول عبر Discord</a></div>`; return; }
  S = await call('GET', '/api/admin/schema'); shell(); show('dashboard');
}
function shell() {
  root.innerHTML = `<div id="wrap"><aside id="side"><div style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><img src="/assets/logo.svg" width="30" alt=""><b>FROST</b></div>
  <a data-t="dashboard">📊 الإحصائيات</a>${Object.keys(S).map(k => `<a data-t="${k}">${esc(S[k].label)}</a>`).join('')}<a data-t="settings">⚙️ الإعدادات</a><a data-t="log">📜 سجل النشاط</a>
  <a href="/?preview=1" target="_blank">👁 معاينة قبل النشر</a><a href="/" target="_blank">🌐 الموقع</a><hr style="border-color:var(--gb);width:100%"><small>${esc(me.name)}</small><a href="/auth/logout">خروج</a></aside><div id="main"></div></div>`;
  document.querySelectorAll('#side a[data-t]').forEach(a => a.onclick = () => show(a.dataset.t));
}
function show(t) { tab = t; document.querySelectorAll('#side a[data-t]').forEach(a => a.classList.toggle('on', a.dataset.t === t)); ({ dashboard, settings, log }[t] || list)(t); }
const m = () => $('#main');
async function dashboard() {
  m().innerHTML = '<p>…</p>'; const d = await call('GET', '/api/admin/stats'); const days = Object.keys(d.views).sort().slice(-14), mx = Math.max(1, ...days.map(x => d.views[x]));
  m().innerHTML = `<h2 class="t">الإحصائيات</h2><div class="stats"><div class="glass stat"><b>${d.mc.error ? '—' : d.mc.online ? 'متصل' : 'غير متصل'}</b><span>حالة ماينكرافت</span></div><div class="glass stat"><b>${d.mc.error ? '—' : d.mc.players}</b><span>اللاعبون</span></div><div class="glass stat"><b>${d.discord.error ? '—' : d.discord.members}</b><span>أعضاء Discord</span></div><div class="glass stat"><b>${d.kick.error ? '—' : d.kick.live ? 'مباشر' : 'غير مباشر'}</b><span>Kick</span></div></div>
  <h3 style="margin:22px 0 10px">المحتوى</h3><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">${Object.keys(d.counts).map(k => `<div class="glass stat"><b>${d.counts[k].published}/${d.counts[k].total}</b><span>${esc(S[k].label)} (منشور/كل)</span></div>`).join('')}</div>
  <h3 style="margin:22px 0 10px">زيارات آخر 14 يوم (فعلية)</h3><div class="glass" style="display:flex;gap:6px;align-items:flex-end;height:150px">${days.length ? days.map(x => `<div title="${x}: ${d.views[x]}" style="flex:1;background:linear-gradient(var(--glow),var(--p2));height:${Math.max(4, d.views[x] / mx * 100)}%;border-radius:4px"></div>`).join('') : '<span class="sub">لا توجد بيانات بعد</span>'}</div>`;
}
async function list(c) {
  const items = await call('GET', '/api/admin/' + c);
  m().innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px"><h2 class="t">${esc(S[c].label)}</h2><button class="btn" id="add">+ إضافة</button></div><div class="glass" style="overflow-x:auto"><table><tr><th></th><th>العنصر</th><th>الحالة</th><th></th></tr>${items.map(i => `<tr><td>${i.image ? `<img class="thumb" src="${esc(i.image)}" alt="">` : ''}</td><td>${esc(i.name || i.title || i.q)}</td><td><span class="tag">${i.status === 'published' ? 'منشور' : 'مسودة'}</span></td><td class="ac"><button class="btn sm" data-e="${i.id}">تعديل</button><button class="btn sm dg" data-d="${i.id}">حذف</button></td></tr>`).join('') || '<tr><td colspan=4 class="sub">فارغ</td></tr>'}</table></div>`;
  $('#add').onclick = () => form(c); m().querySelectorAll('[data-e]').forEach(b => b.onclick = () => form(c, items.find(i => i.id == b.dataset.e)));
  m().querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('تأكيد الحذف؟')) return; try { await call('DELETE', `/api/admin/${c}/${b.dataset.d}`); toast('تم الحذف'); list(c); } catch (e) { toast('خطأ: ' + e.message); } });
}
function form(c, it = {}) {
  m().innerHTML = `<h2 class="t">${it.id ? 'تعديل' : 'إضافة'} — ${esc(S[c].label)}</h2><div class="glass" style="max-width:700px">${S[c].f.map(f => `<label>${esc(f.l)}</label>` + (f.t === 'area' ? `<textarea data-k="${f.k}">${esc(it[f.k])}</textarea>` : f.t === 'image' ? `<input data-k="${f.k}" value="${esc(it[f.k])}" placeholder="رابط أو ارفع صورة"><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-up="${f.k}" style="margin-top:6px">` : `<input data-k="${f.k}" type="${f.t === 'datetime-local' ? 'datetime-local' : 'text'}" value="${esc(it[f.k])}">`)).join('')}
  <label>الترتيب (رقم أكبر = أولًا)</label><input data-k="order" type="number" value="${it.order || 0}"><label>الحالة</label><select data-k="status"><option value="draft">مسودة (لا تظهر للزوار)</option><option value="published" ${it.status === 'published' ? 'selected' : ''}>منشور</option></select>
  <p style="margin-top:16px" class="ac"><button class="btn" id="sv">حفظ</button><button class="btn o" id="cn">إلغاء</button></p></div>`;
  m().querySelectorAll('[data-up]').forEach(inp => inp.onchange = async () => { const f = inp.files[0]; if (!f) return;
    try { const data = await shrink(f); const j = await call('POST', '/api/admin/upload', { data }); m().querySelector(`[data-k="${inp.dataset.up}"]`).value = j.url; toast('تم الرفع'); } catch (e) { toast('خطأ: ' + e.message); } });
  $('#cn').onclick = () => list(c);
  $('#sv').onclick = async () => { const b = {}; m().querySelectorAll('[data-k]').forEach(e => b[e.dataset.k] = e.value); try { await call(it.id ? 'PUT' : 'POST', `/api/admin/${c}` + (it.id ? '/' + it.id : ''), b); toast('تم الحفظ'); list(c); } catch (e) { toast('خطأ: ' + e.message); } };
}
// Resize/compress in the browser so the image fits the 700KB server limit
function shrink(file) { return new Promise((ok, no) => { const url = URL.createObjectURL(file), im = new Image();
  im.onerror = () => no(new Error('ملف غير صالح')); im.onload = () => { let w = im.width, h = im.height; const k = Math.min(1, 1400 / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); URL.revokeObjectURL(url);
    let q = .85, d = c.toDataURL('image/jpeg', q); while (d.length * .75 > 650e3 && q > .3) { q -= .1; d = c.toDataURL('image/jpeg', q); }
    if (d.length * .75 > 650e3) return no(new Error('الصورة كبيرة جدًا')); ok(d); }; im.src = url; }); }
async function settings() {
  const s = await call('GET', '/api/admin/settings'); const L = { serverIp: 'عنوان السيرفر', serverPort: 'Port', discordInvite: 'رابط Discord', discordServerId: 'Server ID', applyChannelId: 'قناة التقديم (ID)', kickChannel: 'قناة Kick', about_ar: 'قصة المدينة (عربي)', about_en: 'About (EN)', applyText_ar: 'نص التقديم (عربي)', applyText_en: 'Apply text (EN)' };
  m().innerHTML = `<h2 class="t">إعدادات الموقع</h2><div class="glass" style="max-width:700px">${Object.keys(L).map(k => `<label>${L[k]}</label>` + (/about|applyText/.test(k) ? `<textarea data-k="${k}">${esc(s[k])}</textarea>` : `<input data-k="${k}" value="${esc(s[k])}">`)).join('')}<p style="margin-top:16px"><button class="btn" id="sv">حفظ</button></p></div>`;
  $('#sv').onclick = async () => { const b = {}; m().querySelectorAll('[data-k]').forEach(e => b[e.dataset.k] = e.value); try { await call('PUT', '/api/admin/settings', b); toast('تم الحفظ'); } catch (e) { toast('خطأ: ' + e.message); } };
}
async function log() { const l = await call('GET', '/api/admin/log'); m().innerHTML = `<h2 class="t">سجل النشاط</h2><div class="glass" style="overflow-x:auto"><table>${l.map(x => `<tr><td dir="ltr">${new Date(x.t).toLocaleString()}</td><td>${esc(x.who)}</td><td>${esc(x.msg)}</td></tr>`).join('') || '<tr><td class="sub">لا يوجد</td></tr>'}</table></div>`; }
init();
