import { $, api, state, esc, field, form, refresh, toast } from '../core.js';
import { t } from '../i18n.js';
import { letters } from '../motion.js';
import { go, chrome } from '../main.js';

const shell = (title, body, img) => `<section class="auth"><figure><img src="/img/${img}.jpg" alt=""></figure><div class="auth-b">${letters(title.toUpperCase(), 'h1', 'rise name')}${body}</div></section>`;
const pass = (label, mode, hint = '') => field('password', label, { type: 'password', hint, attrs: `autocomplete="${mode}-password" maxlength="128" required` });
// Only paths inside this site, so a crafted link cannot send someone elsewhere after logging in.
const next = () => { const n = new URLSearchParams(location.search).get('next'); return n && /^\/(?![/\\])/.test(n) ? n : null; };
const q = () => (next() ? `?next=${encodeURIComponent(next())}` : '');
async function enter() { await refresh(); chrome(); go(next() ?? (state.user.role === 'admin' ? '/admin' : '/portal')); }

export const login = {
  html: () => shell(t('login'), `<form id="a">${field('email', t('email'), { type: 'email', attrs: 'autocomplete="email" required' })}${pass(t('password'), 'current')}<button class="btn" type="submit">${t('login')}</button></form><p><a class="u" href="/forgot">${t('forgot')}</a></p><p class="mute">${t('noaccount')} <a class="u" href="/signup${q()}">${t('signup')}</a></p>`, 'gate'),
  mount: (r) => form($('#a', r), async (d) => { await api('POST', '/auth/login', d); await enter(); }),
};
export const signup = {
  html: () => shell(t('signup'), state.site.signups === false ? '<p class="say">New sign-ups are closed at the moment. You can still translate as a guest.</p>' : `<form id="a">${field('name', t('name'), { attrs: 'autocomplete="name" maxlength="60" required' })}${field('email', t('email'), { type: 'email', attrs: 'autocomplete="email" required' })}${pass(t('password'), 'new', 'At least 10 characters. A short sentence works well.')}<p class="small mute">By signing up you accept the <a class="u" href="/terms">${t('terms')}</a> and <a class="u" href="/privacy">${t('privacy')}</a>.</p><button class="btn" type="submit">${t('signup')}</button></form><p class="mute">${t('haveaccount')} <a class="u" href="/login${q()}">${t('login')}</a></p>`, 'room'),
  mount: (r) => $('#a', r) && form($('#a', r), async (d) => { await api('POST', '/auth/signup', d); await enter(); }),
};
export const forgot = {
  html: () => shell(t('password'), `<p class="say">Enter your email and we will send a link to choose a new password.</p><form id="a">${field('email', t('email'), { type: 'email', attrs: 'autocomplete="email" required' })}<button class="btn" type="submit">${t('send')}</button></form><p><a class="u" href="/login">${t('login')}</a></p>`, 'wall'),
  mount: (r) => { const f = $('#a', r); form(f, async (d) => { await api('POST', '/auth/forgot', d); f.outerHTML = `<p class="focus">If ${esc(d.email)} has an account, a reset link is on its way. It works for one hour.</p>`; }); },
};
export const reset = {
  html: () => shell(t('newpass'), `<form id="a">${pass(t('newpass'), 'new', 'At least 10 characters. You will be logged out everywhere else.')}<button class="btn" type="submit">${t('save')}</button></form>`, 'wall'),
  mount: (r) => form($('#a', r), async (d) => { await api('POST', '/auth/reset', { ...d, token: location.hash.slice(1) || ' ' }); history.replaceState(null, '', '/reset'); await refresh(); chrome(); toast('Password changed. Please log in.'); go('/login'); }),
};
