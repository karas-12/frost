'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeImg = u => /^(\/uploads\/[\w.]+|https?:\/\/[^\s"'<>]+)$/.test(u || '') ? u : '';
const safeUrl = u => /^https?:\/\//.test(u || '') ? u : '#';
let lang = localStorage.getItem('lang') || 'ar', D = null, timers = [];
const preview = new URLSearchParams(location.search).get('preview') === '1';
const UI = {
  ar: { home: 'الرئيسية', about: 'عن المدينة', players: 'اللاعبون', streamers: 'الستريمرز', editors: 'المحررون', discord: 'ديسكورد', gallery: 'المعرض', news: 'الأخبار', rules: 'القوانين', apply: 'التقديم', faq: 'الأسئلة', events: 'الفعاليات',
    copy: 'نسخ العنوان', copied: 'تم النسخ ✓', online: 'متصل', offline: 'غير متصل (قد يكون نائمًا)', status: 'الحالة', pl: 'اللاعبون', ver: 'النسخة', addr: 'عنوان السيرفر', empty: 'لا يوجد محتوى منشور بعد.', unavailable: 'غير متاح حاليًا',
    join: 'انضم إلى ديسكورد', members: 'الأعضاء', onl: 'متصلون الآن', live: 'مباشر الآن', notlive: 'غير مباشر', watch: 'شاهد على Kick', search: 'ابحث في القوانين…', upc: 'الفعاليات القادمة', past: 'الفعاليات السابقة', works: 'الأعمال',
    feat: ['مدينة شتوية بأجواء سينمائية', 'مجتمع نشط على ديسكورد', 'فعاليات وبث مباشر', 'إدارة قريبة من اللاعبين'], featT: 'مميزات المدينة', story: 'قصة المدينة', applyT: 'كيف أقدّم؟', s1: 'انضم إلى سيرفر ديسكورد', s2: 'اذهب إلى قناة التقديم', s3: 'افتح تذكرة عبر بوت التذاكر', s4: 'أجب عن الأسئلة وانتظر الرد', openCh: 'فتح قناة التقديم', ann: 'إعلان', preview: 'وضع المعاينة — يظهر المحتوى غير المنشور أيضًا' },
  en: { home: 'Home', about: 'About', players: 'Players', streamers: 'Streamers', editors: 'Editors', discord: 'Discord', gallery: 'Gallery', news: 'News', rules: 'Rules', apply: 'Apply', faq: 'FAQ', events: 'Events',
    copy: 'Copy address', copied: 'Copied ✓', online: 'Online', offline: 'Offline (may be asleep)', status: 'Status', pl: 'Players', ver: 'Version', addr: 'Server address', empty: 'Nothing published yet.', unavailable: 'Currently unavailable',
    join: 'Join Discord', members: 'Members', onl: 'Online now', live: 'LIVE now', notlive: 'Offline', watch: 'Watch on Kick', search: 'Search rules…', upc: 'Upcoming events', past: 'Past events', works: 'Works',
    feat: ['A cinematic winter city', 'Active Discord community', 'Events & live streams', 'Staff close to players'], featT: 'Features', story: 'Our story', applyT: 'How to apply', s1: 'Join our Discord server', s2: 'Go to the apply channel', s3: 'Open a ticket with the ticket bot', s4: 'Answer the questions and wait for staff', openCh: 'Open apply channel', ann: 'Announcement', preview: 'Preview mode — unpublished content is visible' } };
const t = k => UI[lang][k];
const L = (o, k) => (lang === 'en' && o[k + '_en']) || o[k] || '';
const PAGES = ['home', 'about', 'players', 'streamers', 'editors', 'discord', 'gallery', 'news', 'rules', 'apply', 'faq', 'events'];
const api = u => fetch(u).then(r => r.json());
const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('show'); setTimeout(() => e.classList.remove('show'), 1800); };
const empty = () => `<div class="empty glass">${t('empty')}</div>`;
const head = (k, sub = '') => `<h2 class="t">${t(k)}</h2><p class="sub">${esc(sub)}</p>`;
const img = (u, a = '') => safeImg(u) ? `<img src="${esc(safeImg(u))}" alt="${esc(a)}" loading="lazy" style="width:100%;height:100%;object-fit:cover">` : '❄';
const addr = () => D.settings.serverIp + (D.settings.serverPort ? ':' + D.settings.serverPort : '');
const discordUrl = () => safeUrl(D.settings.discordInvite);
const applyUrl = () => `https://discord.com/channels/${D.settings.discordServerId}/${D.settings.applyChannelId}`;
const fmtD = d => d ? new Date(d).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : '';

const R = {
  async home(el) {
    el.innerHTML = `<section class="hero"><img src="/assets/logo.svg" alt="FROST"><h1>FROST</h1><p class="sub" style="margin:0">Minecraft City</p>
      <div class="ip"><code id="ipc">${esc(addr())}</code><button class="btn" id="cp">${t('copy')}</button></div>
      <div class="stats" id="st"><div class="glass stat"><b>…</b></div></div></section>`;
    $('#cp').onclick = () => copy(addr());
    const s = await api('/api/status');
    $('#st').innerHTML = s.error ? `<div class="glass stat"><b>—</b><span>${t('unavailable')}</span></div>` :
      `<div class="glass stat"><b><i class="dot ${s.online ? 'on' : 'off'}"></i>${s.online ? t('online') : t('offline')}</b><span>${t('status')}</span></div>
       <div class="glass stat"><b>${s.players}${s.max ? ' / ' + s.max : ''}</b><span>${t('pl')}</span></div>
       <div class="glass stat"><b dir="ltr">${esc(s.version || '—')}</b><span>${t('ver')}</span></div>`;
    const ds = await api('/api/discord'); if (!ds.error && ds.members) $('#st').insertAdjacentHTML('beforeend', `<div class="glass stat"><b>${ds.members}</b><span>${t('members')} · Discord</span></div>`);
    timers.push(setInterval(async () => { if ($('#st') && location.hash.match(/home|^#?\/?$/)) R.home.refresh(); }, 60000));
  },
  async about(el) { const st = D.settings;
    el.innerHTML = head('about') + `<div class="glass"><h3>${t('story')}</h3><p style="white-space:pre-line;margin-top:8px">${esc(st['about_' + lang])}</p></div><h3 style="margin:26px 0 12px">${t('featT')}</h3><div class="grid">${UI[lang].feat.map(f => `<div class="glass">❄ ${esc(f)}</div>`).join('')}</div>`; },
  async players(el) { el.innerHTML = head('players') + (D.players.length ? `<div class="grid">${D.players.map(p => `<div class="glass card"><div class="im">${img(p.image, p.name)}</div><div class="bd"><h3>${esc(p.name)}</h3>${p.rank ? `<span class="tag">${esc(p.rank)}</span>` : ''}<p class="sub" style="margin:8px 0 0">${esc(L(p, 'desc'))}</p></div></div>`).join('')}</div>` : empty()); },
  async streamers(el) { const ch = D.settings.kickChannel;
    el.innerHTML = head('streamers') + `<div class="glass row" style="margin-bottom:22px"><div><iframe class="player" id="kp" title="Kick" allowfullscreen></iframe></div><div id="ki"><b>…</b></div></div>` + (D.streamers.length ? `<div class="grid">${D.streamers.map(p => `<div class="glass card"><div class="im">${img(p.image, p.name)}</div><div class="bd"><h3>${esc(p.name)}</h3><span class="tag">${esc(p.platform)}</span><p class="sub" style="margin:8px 0">${esc(L(p, 'desc'))}</p><a class="btn sm" target="_blank" rel="noopener" href="${esc(safeUrl(p.url))}">${t('watch')}</a></div></div>`).join('')}</div>` : '');
    const k = await api('/api/kick'); const live = !k.error && k.live;
    $('#ki').innerHTML = `<h3>kick.com/${esc(ch)}</h3><p>${k.error ? t('unavailable') : `<i class="dot ${live ? 'on' : 'off'}"></i>${live ? t('live') : t('notlive')}`}</p>${live ? `<p class="sub">${esc(k.title || '')} · 👁 ${k.viewers}</p>` : ''}<a class="btn" target="_blank" rel="noopener" href="https://kick.com/${encodeURIComponent(ch)}">${t('watch')}</a>`;
    if (live) $('#kp').src = `https://player.kick.com/${encodeURIComponent(ch)}`; else $('#kp').closest('div').style.display = 'none'; },
  async editors(el) { el.innerHTML = head('editors') + (D.editors.length ? `<div class="grid">${D.editors.map(p => { const w = (p.works || '').split('\n').map(x => x.trim()).filter(x => /^https?:/.test(x));
    return `<div class="glass card"><div class="im">${img(p.image, p.name)}</div><div class="bd"><h3>${esc(p.name)}</h3><p class="sub" style="margin:6px 0">${esc(L(p, 'desc'))}</p>${w.map((u, i) => `<a class="tag" target="_blank" rel="noopener" href="${esc(u)}">${t('works')} ${i + 1}</a> `).join('')}</div></div>`; }).join('')}</div>` : empty()); },
  async discord(el) { el.innerHTML = head('discord') + `<div class="glass" id="dc"><b>…</b></div>`; const d = await api('/api/discord');
    $('#dc').innerHTML = `<h3>${esc(d.name || 'FROST')}</h3>` + (d.error ? `<p class="sub">${t('unavailable')}</p>` : `<div class="stats"><div class="glass stat"><b>${d.members}</b><span>${t('members')}</span></div><div class="glass stat"><b><i class="dot on"></i>${d.online}</b><span>${t('onl')}</span></div></div>`) + `<p style="margin-top:18px"><a class="btn" target="_blank" rel="noopener" href="${esc(discordUrl())}">${t('join')}</a></p>`; },
  async gallery(el) { el.innerHTML = head('gallery') + (D.gallery.length ? `<div class="gal">${D.gallery.map(g => safeImg(g.image) ? `<img src="${esc(g.image)}" alt="${esc(g.title)}" loading="lazy">` : '').join('')}</div>` : empty());
    el.querySelectorAll('.gal img').forEach(i => i.onclick = () => { $('#lb img').src = i.src; $('#lb').hidden = false; }); },
  async news(el) { el.innerHTML = head('news') + (D.news.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">${D.news.map(n => `<article class="glass card">${safeImg(n.image) ? `<div class="im" style="aspect-ratio:16/9">${img(n.image, n.title)}</div>` : ''}<div class="bd">${n.type === 'announcement' ? `<span class="tag">📢 ${t('ann')}</span>` : ''}<h3>${esc(L(n, 'title'))}</h3><p class="sub" style="margin:6px 0;white-space:pre-line">${esc(L(n, 'body'))}</p><small>${fmtD(n.created)}</small></div></article>`).join('')}</div>` : empty()); },
  async rules(el) { el.innerHTML = head('rules') + `<input class="s" id="q" placeholder="${t('search')}"><div id="rl">${D.rules.map((r, i) => `<div class="glass acc" data-s="${esc((L(r, 'title') + ' ' + L(r, 'body')).toLowerCase())}"><h3><span>${i + 1}. ${esc(L(r, 'title'))}</span><span>+</span></h3><div>${esc(L(r, 'body'))}</div></div>`).join('') || empty()}</div>`;
    el.querySelectorAll('.acc').forEach(a => a.onclick = () => a.classList.toggle('open'));
    $('#q').oninput = e => el.querySelectorAll('.acc').forEach(a => a.style.display = a.dataset.s.includes(e.target.value.toLowerCase()) ? '' : 'none'); },
  async apply(el) { el.innerHTML = head('apply') + `<div class="glass"><p>${esc(D.settings['applyText_' + lang])}</p><ol class="steps" style="padding:0;margin-top:14px"><li>${t('s1')}</li><li>${t('s2')}</li><li>${t('s3')}</li><li>${t('s4')}</li></ol>
    <p style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap"><a class="btn" target="_blank" rel="noopener" href="${esc(discordUrl())}">${t('join')}</a><a class="btn o" target="_blank" rel="noopener" href="${esc(applyUrl())}">${t('openCh')}</a></p></div>`; },
  async faq(el) { el.innerHTML = head('faq') + (D.faq.map(f => `<div class="glass acc"><h3><span>${esc(L(f, 'q'))}</span><span>+</span></h3><div>${esc(L(f, 'a'))}</div></div>`).join('') || empty()); el.querySelectorAll('.acc').forEach(a => a.onclick = () => a.classList.toggle('open')); },
  async events(el) { const now = Date.now(), up = D.events.filter(e => !e.date || new Date(e.date) >= now), pa = D.events.filter(e => e.date && new Date(e.date) < now);
    const c = e => `<div class="glass card">${safeImg(e.image) ? `<div class="im" style="aspect-ratio:16/9">${img(e.image, e.title)}</div>` : ''}<div class="bd"><h3>${esc(L(e, 'title'))}</h3><span class="tag">${fmtD(e.date)}</span><p class="sub" style="margin-top:8px">${esc(L(e, 'desc'))}</p></div></div>`;
    el.innerHTML = head('events') + `<h3 style="margin-bottom:12px">${t('upc')}</h3>` + (up.length ? `<div class="grid">${up.map(c).join('')}</div>` : empty()) + `<h3 style="margin:28px 0 12px">${t('past')}</h3>` + (pa.length ? `<div class="grid">${pa.map(c).join('')}</div>` : empty()); },
};
R.home.refresh = async () => { const s = await api('/api/status'); if (s.error || !$('#st')) return; const b = $('#st').querySelectorAll('b'); if (b[1]) b[1].textContent = s.players + (s.max ? ' / ' + s.max : ''); };
function copy(txt) { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).catch(() => { const a = document.createElement('textarea'); a.value = txt; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }).finally(() => toast(t('copied'))); }
async function route() {
  timers.forEach(clearInterval); timers = [];
  const p = (location.hash.replace(/^#\/?/, '') || 'home'); const page = PAGES.includes(p) ? p : 'home';
  document.querySelectorAll('#links a').forEach(a => a.classList.toggle('on', a.dataset.p === page)); $('#links').classList.remove('open');
  const el = $('#app'); el.style.animation = 'none'; el.offsetHeight; el.style.animation = ''; window.scrollTo(0, 0);
  try { await R[page](el); } catch (e) { el.innerHTML = `<div class="empty glass">${t('unavailable')}</div>`; }
}
function applyLang() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; $('#lang').textContent = lang === 'ar' ? 'EN' : 'عربي';
  $('#links').innerHTML = PAGES.map(p => `<a href="#/${p}" data-p="${p}">${t(p)}</a>`).join('');
  if (preview) { const b = $('#previewBar'); b.hidden = false; b.textContent = t('preview'); }
}
(async function init() {
  applyLang(); fetch('/api/hit', { method: 'POST' }).catch(() => {});
  try { D = await api('/api/public' + (preview ? '?preview=1' : '')); } catch { D = { settings: { serverIp: '', serverPort: '' }, players: [], streamers: [], editors: [], news: [], gallery: [], rules: [], events: [], faq: [] }; }
  $('#lang').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; localStorage.setItem('lang', lang); applyLang(); route(); };
  $('#burger').onclick = () => $('#links').classList.toggle('open'); $('#lb').onclick = () => $('#lb').hidden = true;
  addEventListener('hashchange', route); await route();
  setTimeout(() => { $('#loader').style.opacity = 0; setTimeout(() => $('#loader').remove(), 500); }, 700);
  // light snow
  const c = $('#snow'), x = c.getContext('2d'); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  let w, h, f = []; const rs = () => { w = c.width = innerWidth; h = c.height = innerHeight; f = Array.from({ length: Math.min(70, Math.floor(w / 18)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 2 + .6, s: Math.random() * .8 + .3, d: Math.random() * 6 })); }; rs(); addEventListener('resize', rs);
  (function tick() { x.clearRect(0, 0, w, h); x.fillStyle = 'rgba(233,213,255,.8)'; f.forEach(p => { p.y += p.s; p.d += .01; p.x += Math.sin(p.d) * .4; if (p.y > h) { p.y = -5; p.x = Math.random() * w; } x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); }); if (!document.hidden) requestAnimationFrame(tick); else setTimeout(tick, 500); })();
})();
