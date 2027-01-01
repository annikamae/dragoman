import { $, $$, state, refresh, api, toast, esc, icon, iconBtn, form } from './core.js';
import { t, ui, UI, applyUi } from './i18n.js';
import { watch, clearScenes, preload, wipe, toTop, freeze, letters, ScrollTrigger, lenis, calm } from './motion.js';
import home from './pages/home.js';
import { translatorPage, writing, files, phrases } from './pages/tools.js';
import { features, pricing, doc, help, contact, missing } from './pages/site.js';
import { login, signup, forgot, reset } from './pages/auth.js';

const portal = (tab) => ({ needs: 'user', tab, load: () => import('./pages/portal.js').then((m) => m.portal(tab)) });
const admin = (tab) => ({ needs: 'admin', tab, load: () => import('./pages/admin.js').then((m) => m.admin(tab)) });
const ROUTES = {
  '/': home, '/translator': translatorPage, '/tools': writing, '/files': files, '/phrases': phrases, '/features': features, '/pricing': pricing, '/about': doc('about'), '/privacy': doc('privacy'), '/terms': doc('terms'),
  '/help': help, '/contact': contact, '/login': login, '/signup': signup, '/forgot': forgot, '/reset': reset,
  '/portal': portal('dashboard'), '/portal/history': portal('history'), '/portal/saved': portal('saved'), '/portal/settings': portal('settings'), '/portal/billing': portal('billing'), '/portal/checkout': portal('checkout'),
  '/admin': admin('overview'), '/admin/users': admin('users'), '/admin/plans': admin('plans'), '/admin/payments': admin('payments'), '/admin/inbox': admin('inbox'), '/admin/content': admin('content'), '/admin/settings': admin('settings'), '/admin/log': admin('log'),
};
const TITLES = { '/': 'Dragoman: translation with a human ear', '/translator': 'translator', '/tools': 'tools', '/files': 'files', '/phrases': 'phrases', '/features': 'features', '/pricing': 'pricing', '/about': 'about', '/privacy': 'privacy', '/terms': 'terms', '/help': 'help', '/contact': 'contact', '/login': 'login', '/signup': 'signup', '/forgot': 'password', '/reset': 'newpass', '/portal': 'account', '/admin': 'admin' };
const app = $('#app'), top = $('#top'), menu = $('#menu');

/* Frame: header, menu, footer, floating controls */
export function chrome() {
  const u = state.user, acc = u ? [u.role === 'admin' ? '/admin' : '/portal', u.role === 'admin' ? t('admin') : t('account')] : ['/login', t('login')];
  top.innerHTML = `<div><button class="burger" aria-label="${esc(t('menu'))}" aria-expanded="false" aria-controls="menu"><i></i><i></i></button><a class="cap hide-s" href="/translator">${t('translate')}</a></div>
    <a class="logo name" href="/">Dragoman</a>
    <div><select class="pick cap hide-s" aria-label="${esc(t('language'))}">${langs()}</select>${iconBtn('sun', t('theme'), 'data-theme-b')}<a class="cap hide-s" href="${acc[0]}">${acc[1]}</a></div>`;
  const shot = (img, k, h) => `<a href="${h}"><figure><img src="/img/${img}.jpg" alt=""></figure><span class="cap">${t(k)}</span></a>`;
  menu.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(t('menu'))}" data-lenis-prevent><div class="strip">${shot('columns', 'translator', '/translator')}${shot('gate', 'files', '/files')}${shot('wall', 'tools', '/tools')}${shot('table', 'phrases', '/phrases')}${shot('facade', 'features', '/features')}${shot('pool', 'about', '/about')}</div>
    <nav>${['pricing', 'help', 'contact'].map((k) => `<a class="u" href="/${k}">${t(k)}</a>`).join('')}${u ? `${u.role === 'admin' ? `<a class="u" href="/admin">${t('admin')}</a>` : ''}<a class="u" href="/portal">${t('account')}</a><button class="u" data-out>${t('logout')}</button>` : `<a class="u" href="/login">${t('login')}</a><a class="u" href="/signup">${t('signup')}</a>`}<select class="pick" aria-label="${esc(t('language'))}">${langs()}</select></nav></div>`;
  const col = (ks) => `<ul>${ks.map((k) => `<li><a href="/${k}">${t(k)}</a></li>`).join('')}</ul>`;
  $('#foot').innerHTML = `<div class="foot-in">${letters('DRAGOMAN', 'p')}<nav aria-label="Footer">${col(['translator', 'files', 'tools', 'phrases'])}${col(['features', 'pricing', 'about'])}${col(['help', 'contact'])}${col(['privacy', 'terms'])}</nav><p class="base mute"><span>Dragoman, ${new Date().getFullYear()}</span><span>Translations by Google Gemini. Payments in test mode.</span></p></div>`;
  let away = false; try { away = sessionStorage.getItem('nocard'); } catch { /* storage blocked */ }
  $('#float').innerHTML = `${away ? '' : `<div class="card3 away"><a href="/phrases"><span class="say" style="font-size:22px">${t('phrases')}</span></a><button aria-label="${esc(t('close'))}">×</button></div>`}<button class="ico fb" aria-label="${esc(t('feedback'))}" title="${esc(t('feedback'))}">${icon('talk')}</button>`;
  $('.burger', top).onclick = () => openMenu(menu.hidden);
  $('[data-theme-b]', top).onclick = () => { const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = n; try { localStorage.setItem('theme', n); } catch { /* storage blocked */ } };
  $$('.pick').forEach((s) => (s.onchange = () => { applyUi(s.value); openMenu(false); chrome(); render(); }));
  const out = $('[data-out]', menu); if (out) out.onclick = async () => { await api('POST', '/auth/logout'); await refresh(); openMenu(false); chrome(); go('/'); };
  const card = $('.card3 button'); if (card) card.onclick = () => { $('.card3').remove(); try { sessionStorage.setItem('nocard', 1); } catch { /* storage blocked */ } };
  $('.fb').onclick = feedback; watch($('#foot'));
}
const langs = () => Object.entries(UI).map(([c, n]) => `<option value="${c}" lang="${c}" ${c === ui ? 'selected' : ''}>${n}</option>`).join('');

function openMenu(on) {
  const b = $('.burger', top); b.setAttribute('aria-expanded', on); b.setAttribute('aria-label', t(on ? 'close' : 'menu'));
  app.inert = on; $('#foot').inert = on; $('#float').inert = on; freeze(on);
  if (on) { menu.hidden = false; void menu.offsetWidth; menu.classList.add('open'); top.classList.add('light'); top.classList.remove('dark', 'solid', 'hush'); } else {
    menu.classList.remove('open'); setTimeout(() => { if (!menu.classList.contains('open')) menu.hidden = true; }, calm ? 0 : 800); top.classList.remove('light'); tone();
  }
}
menu.addEventListener('click', (e) => { if (e.target === menu) openMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { openMenu(false); $('.burger', top).focus(); } });

// The header takes the colours of whatever lies beneath it.
function tone() {
  if (menu.classList.contains('open')) return;
  const s = $$('[data-tone]', app).find((x) => { const r = x.getBoundingClientRect(); return r.top <= 28 && r.bottom > 28; });
  top.classList.toggle('dark', s?.dataset.tone === 'dark');
  top.classList.toggle('solid', scrollY > 24); top.classList.toggle('hush', location.pathname === '/' && scrollY < 40);
  const card = $('.card3'); if (card) card.classList.toggle('away', !(['/', '/features', '/about'].includes(location.pathname) && scrollY > innerHeight * .8 && scrollY + innerHeight < document.documentElement.scrollHeight - 320));
}
addEventListener('scroll', tone, { passive: true }); addEventListener('resize', tone);

function feedback() {
  const d = document.createElement('dialog'); d.className = 'ask';
  d.innerHTML = `<form><p class="say">How was it?</p><fieldset class="rate"><legend class="cap mute">From 1 to 5</legend>${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="rating" value="${n}" required><span class="name">${n}</span></label>`).join('')}</fieldset><div class="field"><label for="fb-t">What should we change? (optional)</label><textarea id="fb-t" name="body" rows="4" maxlength="2000"></textarea></div><button class="btn" type="submit">${t('send')}</button><button type="button" class="ico close" aria-label="${esc(t('close'))}">${icon('x')}</button></form>`;
  document.body.append(d); d.onclose = () => d.remove(); $('.close', d).onclick = () => d.close();
  form($('form', d), async (x) => { if (!x.rating) throw new Error('Choose a number from 1 to 5.'); await api('POST', '/feedback', { rating: +x.rating, body: x.body }); d.close(); toast('Thank you. We read every note.'); });
  d.showModal();
}

/* Router */
let serial = 0;
async function render() {
  const mine = ++serial, path = location.pathname.replace(/(.)\/$/, '$1'); let p = Object.hasOwn(ROUTES, path) ? ROUTES[path] : missing;
  if (p.needs && !state.user) { history.replaceState(null, '', `/login?next=${encodeURIComponent(path)}`); return render(); }
  if (p.needs === 'admin' && state.user.role !== 'admin') p = missing;
  clearScenes(); window.speechSynthesis?.cancel();
  if (p.load) p = await p.load(); if (mine !== serial) return;
  const k = TITLES[path] ?? TITLES[`/${path.split('/')[1]}`]; document.title = path === '/' ? TITLES['/'] : `${k ? t(k) : 'Page not found'} | Dragoman`;
  const root = document.createElement('div'); root.className = 'view';
  const notice = state.site.notice ? `<p class="notice">${esc(state.site.notice)}</p>` : '';
  root.innerHTML = notice + p.html(); root.classList.toggle('noted', Boolean(notice)); app.replaceChildren(root);
  document.body.dataset.page = path === '/' ? 'home' : path.split('/')[1]; toTop(); tone();
  try { await p.mount?.(root); } catch (e) { if (mine === serial) { if (e.status === 401) { await refresh(); chrome(); return go('/login'); } root.insertAdjacentHTML('beforeend', `<div class="page"><div class="stop" role="alert"><p>${esc(e.message)}</p><button class="btn slim" data-again>Try again</button></div></div>`); $('[data-again]', root).onclick = render; } }
  if (mine !== serial) return; watch(root); ScrollTrigger.refresh(); lenis?.resize(); tone();
}
export function go(path) {
  if (path === location.pathname + location.search) return render();
  history.pushState(null, '', path); return wipe(render).then(() => app.focus({ preventScroll: true }));
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download')) return;
  const u = new URL(a.href); if (u.origin !== location.origin || u.pathname.startsWith('/api') || a.getAttribute('href').startsWith('#')) return;
  e.preventDefault(); if (!menu.hidden) openMenu(false); go(u.pathname + u.search);
});
addEventListener('popstate', () => wipe(render));
history.scrollRestoration = 'manual';

// Not awaited at the top level: the portal and admin modules import this one, so it must finish loading first.
(async () => {
  applyUi();
  await refresh().catch((e) => toast(e.message));
  chrome();
  await preload(location.pathname === '/' ? home.images : []);
  await render();
})();
