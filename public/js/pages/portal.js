import { L } from '../copy.js';
import { $, $$, api, state, esc, num, money, when, day, deviceZone, field, form, toast, ask, icon, iconBtn, copy, refresh } from '../core.js';
import { t } from '../i18n.js';
import { LANGUAGES, isRtl } from '../languages.js';
import { TONES, langLabel } from '../translator.js';
import { days } from '../charts.js';
import { go, chrome } from '../main.js';

const TABS = [['dashboard', '/portal'], ['history', '/portal/history'], ['saved', '/portal/saved', 'favourites'], ['settings', '/portal/settings'], ['billing', '/portal/billing']];
export const frame = (tabs, on, title, body) => `<section class="desk"><nav class="side cap" aria-label="Account">${tabs.map(([k, h, l]) => `<a href="${h}" ${k === on ? 'aria-current="page"' : ''}>${t(l ?? k)}</a>`).join('')}</nav><div class="work"><h1 class="name">${esc(title)}</h1>${body}</div></section>`;
export const figure = (label, value, note = '') => `<div class="fig"><p class="cap mute">${label}</p><p class="name">${value}</p>${note ? `<p class="small mute">${note}</p>` : ''}</div>`;
export const KIND = { text: 'Translation', document: 'Document', image: 'Image', grammar: 'Grammar', rewrite: 'Rewriting', summarise: 'Summary' };

const entry = (x) => `<li class="entry" data-id="${x.id}"><p class="small mute">${KIND[x.kind]}, ${esc(langLabel(x.source))}${x.source === x.target ? '' : ` → ${esc(langLabel(x.target))}`}, ${when(x.created_at)}</p><div class="entry-b"><p class="clip" dir="auto">${esc(x.input)}</p><p class="clip" dir="${isRtl(x.target) ? 'rtl' : 'auto'}" lang="${esc(x.target)}">${esc(x.output)}</p></div>
  <div class="entry-a">${iconBtn('copy', t('copy'), 'data-c')}${iconBtn('heart', t('save'), `data-f aria-pressed="${Boolean(x.fav)}"`).replace('class="ico"', 'class="ico heart"')}${x.kind === 'text' ? `<button class="small u" data-again>${L('Translate again')}</button>` : ''}${iconBtn('trash', 'Delete', 'data-d')}</div></li>`;
function wire(list, items) {
  list.onclick = async (e) => {
    const li = e.target.closest('.entry'), b = e.target.closest('button'); if (!li) return; const x = items.find((i) => i.id === +li.dataset.id);
    if (!b) { li.classList.toggle('full'); return; }
    try {
      if ('c' in b.dataset) copy(x.output);
      if ('f' in b.dataset) { const on = !x.fav; await api('PUT', `/account/history/${x.id}/fav`, { fav: on }); x.fav = on; b.setAttribute('aria-pressed', on); }
      if ('d' in b.dataset) { await api('DELETE', `/account/history/${x.id}`); li.remove(); toast('Deleted'); }
      if ('again' in b.dataset) { sessionStorage.setItem('again', JSON.stringify({ input: x.input, target: x.target })); go('/translator'); }
    } catch (err) { toast(err.message); }
  };
}

const views = {
  dashboard: {
    title: () => state.user.name, body: '<div data-x></div>',
    async mount(r) {
      const d = await api('GET', '/account/dashboard'), q = d.quota, x = $('[data-x]', r);
      x.innerHTML = `<div class="left-b"><p class="name huge">${num(q.left)}</p><div><p class="say">${L('requests left today, out of {n}', { n: num(q.limit) })}</p><div class="meter" role="meter" aria-valuemin="0" aria-valuemax="${q.limit}" aria-valuenow="${q.used}" aria-label="Requests used today"><i style="width:${Math.min(100, q.used / q.limit * 100)}%"></i></div><p class="small mute">${L('{n} used. Starts again {d}.', { n: num(q.used), d: when(q.resetsAt) })}</p></div></div>
        <div class="figs">${figure(L('Plan'), esc(q.planName), q.plan === 'premium' ? '' : `<a class="u" href="/pricing">${L('See Premium')}</a>`)}${figure(L('All requests'), num(d.totals.requests))}${figure(L('Characters'), num(d.totals.chars))}${figure(t('favourites'), num(d.saved))}</div><div data-ch></div>
        <h2 class="cap sub">${L('Recent')}</h2>${d.recent.length ? `<ul class="entries">${d.recent.map(entry).join('')}</ul>` : `<p class="empty say">${L('Nothing here yet.')} <a class="u" href="/translator">${t('translate')}</a></p>`}`;
      days($('[data-ch]', x), d.times.map((v) => [v, 1]), L('Requests a day')); const l = $('.entries', x); if (l) wire(l, d.recent);
    },
  },
  history: list(false), saved: list(true),
  settings: {
    title: () => t('settings'),
    body: () => { const u = state.user; return `<form id="p" class="set"><h2 class="say">Profile</h2><div>${field('name', t('name'), { value: u.name, attrs: 'autocomplete="name" maxlength="60" required' })}${field('email', t('email'), { type: 'email', value: u.email, attrs: 'autocomplete="email" required' })}${field('current', 'Current password', { type: 'password', hint: 'Only needed when you change your email.', attrs: 'autocomplete="current-password"' })}<button class="btn" type="submit">Save profile</button></div></form>
      <form id="s" class="set"><h2 class="say">Preferences</h2><div><div class="field"><label for="f-target">Translate into</label><select class="sel" id="f-target" name="target">${LANGUAGES.map((l) => `<option value="${l[0]}" ${l[0] === u.target ? 'selected' : ''}>${l[2]} (${l[1]})</option>`).join('')}</select></div><div class="field"><label for="f-tone">${t('tone')}</label><select class="sel" id="f-tone" name="tone">${TONES.map((x) => `<option value="${x}" ${x === u.tone ? 'selected' : ''}>${t(x)}</option>`).join('')}</select></div>
        <div class="field"><label for="f-tz">Time zone</label><select class="sel" id="f-tz" name="tz"><option value="">Automatic (${esc(deviceZone)})</option>${Intl.supportedValuesOf('timeZone').map((z) => `<option ${z === u.tz ? 'selected' : ''}>${z}</option>`).join('')}</select><p class="hint">It is now ${when(Date.now())}.</p></div><label class="check"><input type="checkbox" name="keepHistory" ${u.keepHistory ? 'checked' : ''}><span>Keep a history of my translations</span></label><button class="btn" type="submit">Save preferences</button></div></form>
      <form id="w" class="set"><h2 class="say">Password</h2><div>${field('current', 'Current password', { type: 'password', attrs: 'autocomplete="current-password" required' }).replaceAll('current"', 'current2"').replace('name="current2"', 'name="current"').replace('autocomplete="current-password"', 'autocomplete="current-password"')}${field('password', t('newpass'), { type: 'password', hint: 'At least 10 characters. Other devices will be logged out.', attrs: 'autocomplete="new-password" required' })}<button class="btn" type="submit">Change password</button></div></form>
      <div class="set"><h2 class="say">Your data</h2><div class="row"><a class="btn ghost" href="/api/account/export" download>Download my data</a><button class="btn ghost" id="lo">${t('logout')}</button></div></div>
      ${u.role === 'admin' ? '' : `<form id="x" class="set"><h2 class="say">Delete account</h2><div><p class="mute">This removes your profile, history and saved translations. It cannot be undone.</p>${field('del', 'Your password', { type: 'password', attrs: 'autocomplete="current-password" required' })}<button class="btn danger" type="submit">Delete my account</button></div></form>`}`; },
    mount(r) {
      form($('#p', r), async (d) => { state.user = (await api('PUT', '/account/profile', d)).user; toast('Profile saved'); });
      form($('#s', r), async (d) => { state.user = (await api('PUT', '/account/settings', { ...d, keepHistory: 'keepHistory' in d })).user; try { localStorage.setItem('to', d.target); localStorage.setItem('tone', d.tone); } catch { /* storage blocked */ } $('#s .hint', r).textContent = `It is now ${when(Date.now())}.`; toast('Preferences saved'); });
      form($('#w', r), async (d, f) => { await api('PUT', '/account/password', d); f.reset(); toast('Password changed'); });
      $('#lo', r).onclick = async () => { await api('POST', '/auth/logout'); await refresh(); chrome(); go('/'); };
      const x = $('#x', r); if (x) form(x, async (d) => { if (!(await ask('Delete your account and everything in it?', 'Delete my account'))) return; await api('DELETE', '/account', { current: d.del }); await refresh(); chrome(); toast('Your account has been deleted.'); go('/'); });
    },
  },
  billing: {
    title: () => t('billing'), body: '<div data-x></div>',
    async mount(r) {
      const d = await api('GET', '/account/billing'), x = $('[data-x]', r), pro = d.quota.plan === 'premium', p = d.plans.find((y) => y.id === 'premium');
      x.innerHTML = `<div class="left-b"><p class="name huge">${esc(d.quota.planName)}</p><div><p class="say">${num(d.quota.limit)} requests a day, up to ${num(d.quota.maxChars)} characters each</p><p class="small mute">${pro ? (d.planUntil ? `Until ${day(d.planUntil)}. It does not renew by itself.` : 'No end date.') : `${esc(p.name)} is ${money(p.price_cents)} for 30 days.`}</p><p class="row">${pro ? (state.user.role === 'admin' ? '' : '<button class="btn ghost" data-dn>Return to Free</button>') : `<a class="btn" href="/portal/checkout">${L('Get {n}', { n: esc(p.name) })}</a>`}</p></div></div>
        <h2 class="cap sub">Billing records</h2>${d.payments.length ? payTable(d.payments) : '<p class="empty say">No payments yet.</p>'}`;
      const b = $('[data-dn]', x); if (b) b.onclick = async () => { if (!(await ask('Return to the Free plan now? The remaining days of Premium will be lost.', 'Return to Free'))) return; try { await api('POST', '/account/billing/downgrade'); await refresh(); toast('You are on the Free plan.'); go('/portal/billing'); } catch (e) { toast(e.message); } };
    },
  },
  checkout: {
    title: () => 'Checkout',
    body: '<div class="pay"><form id="c"><p class="test"><strong>Test mode.</strong> Nothing is charged. Use 4242 4242 4242 4242 to succeed or 4000 0000 0000 0002 to be declined, with any future date and any code. Never enter a real card.</p>' + field('number', 'Test card number', { attrs: 'inputmode="numeric" autocomplete="off" maxlength="23" placeholder="4242 4242 4242 4242" required' }) + `<div class="duo">${field('exp', 'Expiry', { attrs: 'inputmode="numeric" autocomplete="off" placeholder="MM/YY" maxlength="7" required' })}${field('cvc', 'Security code', { attrs: 'inputmode="numeric" autocomplete="off" maxlength="4" placeholder="123" required' })}</div><button class="btn" type="submit">Pay in test mode</button></form><div class="sum" data-x></div></div>`,
    async mount(r) {
      const d = await api('GET', '/account/billing'), p = d.plans.find((y) => y.id === 'premium');
      $('[data-x]', r).innerHTML = `<p class="cap mute">${esc(p.name)}, 30 days</p><p class="name price">${money(p.price_cents)}</p><ul class="mute"><li>${num(p.daily_limit)} requests a day</li><li>${num(p.max_chars)} characters at a time</li>${p.files ? '<li>Documents and images</li>' : ''}${p.favourites ? '<li>Favourites</li>' : ''}${p.priority ? '<li>Priority support</li>' : ''}</ul>`;
      const f = $('#c', r); f.elements.number.oninput = (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})(?=.)/g, '$1 '); }; f.elements.exp.oninput = (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); e.target.value = v.length > 2 ? `${v.slice(0, 2)}/${v.slice(2)}` : v; };
      form(f, async (v) => { const x = await api('POST', '/account/billing/checkout', v); await refresh(); toast(`Welcome to Premium. Receipt ${x.ref}.`); go('/portal/billing'); });
    },
  },
};
export const payTable = (ps, extra) => `<div class="scroll" tabindex="0" role="region" aria-label="Payments"><table><thead><tr><th>Receipt</th>${extra ? '<th>Account</th>' : ''}<th>Date</th><th>Card</th><th class="n">Amount</th><th>Status</th>${extra ? '<th></th>' : ''}</tr></thead><tbody>${ps.map((p) => `<tr><td class="ref">${esc(p.ref)}</td>${extra ? `<td>${esc(p.email)}</td>` : ''}<td>${when(p.created_at)}</td><td>ending ${esc(p.last4)}</td><td class="n">${money(p.amount_cents, p.currency)}</td><td><span class="st ${p.status}">${{ paid: 'Paid', declined: 'Declined', refunded: 'Refunded' }[p.status]}</span></td>${extra ? `<td>${extra(p)}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;

function list(saved) {
  return {
    title: () => t(saved ? 'favourites' : 'history'),
    body: () => (saved && !state.quota.favourites ? '<div class="empty"><p class="say">Keep the translations you return to. Saving is part of Premium.</p><p><a class="btn" href="/pricing">See Premium</a></p></div>' : `<div class="bar2"><div class="field"><label for="hq">${t('search')}</label><input id="hq" type="search"></div>${saved ? '' : '<button class="btn danger slim" data-all>Clear history</button>'}</div><ul class="entries"></ul><p class="mid"><button class="btn ghost" data-more hidden>Show more</button></p>`),
    async mount(r) {
      const ul = $('.entries', r); if (!ul) return; let items = [], run = 0; const q = $('#hq', r), more = $('[data-more]', r);
      const load = async (fresh) => {
        const mine = ++run, d = await api('GET', `/account/history?${new URLSearchParams({ q: q.value, saved: saved ? '1' : '', before: fresh ? '' : items.at(-1).id })}`); if (mine !== run) return;
        if (fresh) { items.length = 0; ul.innerHTML = ''; } items.push(...d.items); ul.insertAdjacentHTML('beforeend', d.items.map(entry).join('')); more.hidden = !d.more;
        if (!items.length) ul.innerHTML = `<li class="empty say">${q.value ? 'Nothing matches that search.' : saved ? 'Press the heart beside a translation to keep it here.' : state.user.keepHistory ? 'Your translations will appear here.' : 'History is switched off in Settings.'}</li>`;
      };
      wire(ul, items); let timer; q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => load(true).catch((e) => toast(e.message)), 250); }; more.onclick = () => load(false).catch((e) => toast(e.message));
      const all = $('[data-all]', r); if (all) all.onclick = async () => { if (await ask('Clear your whole history, including saved translations?', 'Clear history')) { await api('DELETE', '/account/history'); load(true); } };
      await load(true);
    },
  };
}
export const portal = (tab) => { const v = views[tab]; return { html: () => frame(TABS, tab === 'checkout' ? 'billing' : tab, v.title(), typeof v.body === 'function' ? v.body() : v.body), mount: v.mount }; };
