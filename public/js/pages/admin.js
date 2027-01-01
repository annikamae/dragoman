import { $, $$, api, esc, num, money, when, day, field, form, toast, ask } from '../core.js';
import { frame, figure, payTable, KIND } from './portal.js';
import { days, rows } from '../charts.js';

const TABS = [['overview', '/admin', 'Overview'], ['users', '/admin/users', 'Users'], ['plans', '/admin/plans', 'Plans and limits'], ['payments', '/admin/payments', 'Payments'], ['inbox', '/admin/inbox', 'Inbox'], ['content', '/admin/content', 'FAQs and pages'], ['settings', '/admin/settings', 'Site settings'], ['log', '/admin/log', 'Error log']];
const area = (n, l, v, r = 8) => `<div class="field"><label for="f-${n}">${l}</label><textarea id="f-${n}" name="${n}" rows="${r}" data-lenis-prevent>${esc(v)}</textarea><p class="err" id="e-${n}" hidden></p></div>`;
const check = (n, l, on) => `<label class="check"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}><span>${l}</span></label>`;
const act = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

const views = {
  overview: async (x) => {
    const s = await api('GET', '/admin/stats');
    x.innerHTML = `${s.engine.connected ? '' : '<div class="stop"><p>Gemini is not connected. Add GEMINI_API_KEY to the .env file on the server and restart it. Until then only the phrasebook can translate.</p></div>'}
      <div class="figs">${figure('Users', num(s.users), `${num(s.newUsers)} new in 7 days`)}${figure('Premium users', num(s.premium))}${figure('Requests, all time', num(s.requests))}${figure('Test revenue', money(s.revenue))}</div>
      <div class="split"><div data-a></div><div data-b></div></div>
      <h2 class="cap sub">Gemini API</h2><div class="figs">${figure('Calls today', num(s.today.n), `of ${num(s.cap)} allowed by the site limit`)}${figure('Tokens today', num(s.today.tokens), `${num(s.tokens)} in total`)}${figure('Average time', s.avgMs ? `${(s.avgMs / 1000).toFixed(1)} s` : 'None yet', 'last 7 days')}${figure('Failed calls', num(s.failed), '<a class="u" href="/admin/log">last 7 days, see log</a>')}</div>
      <p class="small mute">Model: ${esc(s.engine.model)}. ${s.unread ? `<a class="u" href="/admin/inbox">${num(s.unread)} unread in the inbox</a>` : 'The inbox is read.'}</p>`;
    days($('[data-a]', x), s.byHour.map((h) => [h.t, h.n]), 'Requests a day'); rows($('[data-b]', x), s.byKind.map((k) => [KIND[k.kind] ?? k.kind, k.n]), 'What people use');
  },
  users: async (x) => {
    x.innerHTML = '<div class="bar2"><div class="field"><label for="uq">Search name or email</label><input id="uq" type="search"></div><div class="field"><label for="up">Plan</label><select class="sel" id="up"><option value="">All</option><option value="free">Free</option><option value="premium">Premium</option></select></div></div><div data-t></div>';
    let page = 0; const box = $('[data-t]', x);
    const load = act(async () => {
      const d = await api('GET', `/admin/users?${new URLSearchParams({ q: $('#uq', x).value, plan: $('#up', x).value, page })}`);
      box.innerHTML = `<div class="scroll" tabindex="0" role="region" aria-label="Users"><table><thead><tr><th>Name</th><th>Plan</th><th class="n">Requests</th><th>Joined</th><th>Last seen</th><th>Status</th><th></th></tr></thead><tbody>${d.users.map((u) => `<tr data-id="${u.id}" data-n="${esc(u.name)}"><td><button class="u" data-v>${esc(u.name)}</button><br><span class="small mute">${esc(u.email)}</span></td><td>${u.role === 'admin' ? 'Admin' : `<select class="sel mini" data-p aria-label="Plan for ${esc(u.name)}"><option value="free" ${u.plan === 'free' ? 'selected' : ''}>Free</option><option value="premium" ${u.plan === 'premium' ? 'selected' : ''}>Premium</option></select>`}</td><td class="n">${num(u.requests)}</td><td>${day(u.created_at)}</td><td>${when(u.last_seen)}</td><td><span class="st ${u.blocked ? 'declined' : 'paid'}">${u.blocked ? 'Blocked' : 'Active'}</span></td><td class="acts">${u.role === 'admin' ? '' : `<button class="u" data-b="${u.blocked ? 0 : 1}">${u.blocked ? 'Unblock' : 'Block'}</button><button class="u bad" data-d>Delete</button>`}</td></tr>`).join('')}</tbody></table></div>${d.users.length ? '' : '<p class="empty say">No one matches that.</p>'}<p class="pager small"><button class="u" data-pg="-1" ${page ? '' : 'disabled'}>Previous</button><span class="mute">${num(d.total)} in total</span><button class="u" data-pg="1" ${(page + 1) * 20 < d.total ? '' : 'disabled'}>Next</button></p>`;
    });
    let tm; $('#uq', x).oninput = () => { clearTimeout(tm); tm = setTimeout(() => { page = 0; load(); }, 250); }; $('#up', x).onchange = () => { page = 0; load(); };
    box.onchange = act(async (e) => { const s = e.target.closest('[data-p]'); if (!s) return; await api('PATCH', `/admin/users/${s.closest('tr').dataset.id}`, { plan: s.value }); toast('Plan changed'); });
    box.onclick = act(async (e) => {
      const b = e.target.closest('button'); if (!b) return; if (b.dataset.pg) { page += +b.dataset.pg; return load(); }
      const tr = b.closest('tr'), { id, n } = tr.dataset;
      if ('v' in b.dataset) { const u = await api('GET', `/admin/users/${id}`), d = document.createElement('dialog'); d.className = 'ask'; d.innerHTML = `<form method="dialog"><p class="say">${esc(u.name)}</p><p class="mute">${esc(u.email)}<br>${u.role === 'admin' ? 'Administrator' : u.plan === 'premium' ? `Premium${u.plan_until ? ` until ${day(u.plan_until)}` : ', no end date'}` : 'Free'}. Joined ${day(u.created_at)}.</p><div data-k></div><h3 class="cap sub">Payments</h3>${u.payments.length ? `<ul>${u.payments.map((p) => `<li class="small">${day(p.created_at)}, ${money(p.amount_cents)}, ${p.status}</li>`).join('')}</ul>` : '<p class="mute">None.</p>'}<div class="row"><button class="btn ghost">Close</button></div></form>`; rows($('[data-k]', d), u.byKind.map((k) => [KIND[k.kind], k.n]), 'Use'); document.body.append(d); d.onclose = () => d.remove(); d.showModal(); return; }
      if ('b' in b.dataset) { if (b.dataset.b === '1' && !(await ask(`Block ${n}? They will be logged out at once.`, 'Block'))) return; await api('PATCH', `/admin/users/${id}`, { blocked: b.dataset.b === '1' }); }
      if ('d' in b.dataset) { if (!(await ask(`Delete ${n} and all their translations? This cannot be undone.`))) return; await api('DELETE', `/admin/users/${id}`); toast('User deleted'); }
      load();
    });
    await load();
  },
  plans: async (x) => {
    const { plans } = await api('GET', '/admin/plans');
    x.innerHTML = plans.map((p) => `<form class="set" data-p="${p.id}"><h2 class="say">${esc(p.name)}</h2><div><div class="duo">${field('name', 'Name', { value: p.name })}${p.id === 'premium' ? field('price', 'Price in US dollars, 30 days', { type: 'number', value: p.price_cents / 100, attrs: 'step="0.01" min="1"' }) : ''}</div><div class="duo">${field('daily_limit', 'Requests a day', { type: 'number', value: p.daily_limit, attrs: 'min="0"' })}${field('max_chars', 'Characters at a time', { type: 'number', value: p.max_chars, attrs: 'min="50" max="50000"' })}</div>${p.id === 'guest' ? '' : check('history', 'History', p.history) + check('files', 'Documents and images', p.files) + check('favourites', 'Favourites', p.favourites) + check('priority', 'Priority support', p.priority)}<button class="btn" type="submit">Save ${esc(p.name)}</button></div></form>`).join('').replace(/(id|for)="(f|e)-/g, (m) => m);
    $$('form', x).forEach((f) => { $$('[id]', f).forEach((e) => (e.id += f.dataset.p)); $$('label[for]', f).forEach((l) => (l.htmlFor += f.dataset.p));
      form(f, async (d) => { await api('PUT', `/admin/plans/${f.dataset.p}`, { name: d.name, price_cents: Math.round(+(d.price ?? 0) * 100), daily_limit: +d.daily_limit, max_chars: +d.max_chars, ...Object.fromEntries(['history', 'files', 'favourites', 'priority'].map((k) => [k, k in d])) }); toast('Plan saved'); }); });
  },
  payments: async (x) => {
    const { payments } = await api('GET', '/admin/payments');
    x.innerHTML = payments.length ? payTable(payments, (p) => (p.status === 'paid' ? `<button class="u" data-r="${p.id}">Refund</button>` : '')) : '<p class="empty say">No payments yet.</p>';
    x.onclick = act(async (e) => { const b = e.target.closest('[data-r]'); if (!b || !(await ask('Refund this test payment? If it pays for the current Premium period, the account returns to Free.', 'Refund'))) return; await api('POST', `/admin/payments/${b.dataset.r}/refund`); toast('Refunded'); views.payments(x); });
  },
  inbox: async (x) => {
    const d = await api('GET', '/admin/inbox');
    const item = (k, m, h, s) => `<li class="note ${m.read ? 'read' : ''}" data-k="${k}" data-id="${m.id}"><div><p class="say">${h}</p><p class="small mute">${s}, ${when(m.created_at)}</p>${m.body ? `<p class="pre">${esc(m.body)}</p>` : ''}</div><p class="acts"><button class="u" data-m="${m.read ? 0 : 1}">${m.read ? 'Mark unread' : 'Mark read'}</button><button class="u bad" data-d>Delete</button></p></li>`;
    x.innerHTML = `<h2 class="cap sub">Messages</h2><ul>${d.messages.map((m) => item('messages', m, `${m.priority ? '<span class="st pri">Priority</span> ' : ''}${esc(m.subject)}`, `${esc(m.name)}, <a class="u" href="mailto:${esc(m.email)}">${esc(m.email)}</a>`)).join('') || '<li class="empty mute">No messages.</li>'}</ul><h2 class="cap sub">Feedback</h2><ul>${d.feedback.map((m) => item('feedback', m, `${m.rating} out of 5`, esc(m.name ?? 'Guest'))).join('') || '<li class="empty mute">No feedback.</li>'}</ul>`;
    x.onclick = act(async (e) => { const b = e.target.closest('button'), n = e.target.closest('.note'); if (!b) return; const u = `/admin/${n.dataset.k}/${n.dataset.id}`; if ('m' in b.dataset) await api('PATCH', u, { read: b.dataset.m === '1' }); else if (await ask('Delete this message?')) await api('DELETE', u); else return; views.inbox(x); });
  },
  content: async (x) => {
    const [{ faqs }, { pages }] = await Promise.all([api('GET', '/admin/faqs'), api('GET', '/admin/pages')]);
    const faq = (f) => `<details class="qa" data-f="${f.id ?? ''}"><summary><span class="say">${f.id ? esc(f.q) : 'Add a question'}</span>${f.id && !f.published ? '<span class="st">Hidden</span>' : ''}</summary><form>${field('q', 'Question', { value: f.q })}${area('a', 'Answer', f.a, 4)}${field('sort', 'Order', { type: 'number', value: f.sort })}${check('published', 'Visible on the site', f.published)}<div class="row"><button class="btn" type="submit">Save</button>${f.id ? '<button type="button" class="btn danger" data-d>Delete</button>' : ''}</div></form></details>`;
    x.innerHTML = `<h2 class="cap sub">Questions</h2>${faqs.map(faq).join('')}${faq({ q: '', a: '', sort: (faqs.at(-1)?.sort ?? 0) + 10, published: 1 })}<h2 class="cap sub">Pages</h2><p class="small mute">Leave an empty line between paragraphs. Start a heading with ##, a list item with a dash, and put ** around bold words.</p>${pages.map((p) => `<details class="qa" data-g="${p.slug}"><summary><span class="say">${esc(p.title)}</span></summary><form>${field('title', 'Title', { value: p.title })}${area('body', 'Text', p.body, 18)}<button class="btn" type="submit">Save page</button></form></details>`).join('')}`;
    $$('details', x).forEach((d, i) => {
      const f = $('form', d); $$('[id]', f).forEach((e) => (e.id += `-${i}`)); $$('label[for]', f).forEach((l) => (l.htmlFor += `-${i}`));
      form(f, async (v) => { if (d.dataset.g) await api('PUT', `/admin/pages/${d.dataset.g}`, v); else { const id = d.dataset.f; await api(id ? 'PUT' : 'POST', `/admin/faqs${id ? `/${id}` : ''}`, { q: v.q, a: v.a, sort: +v.sort, published: 'published' in v }); views.content(x); } toast('Saved'); });
      const del = $('[data-d]', d); if (del) del.onclick = act(async () => { if (await ask('Delete this question?')) { await api('DELETE', `/admin/faqs/${d.dataset.f}`); views.content(x); } });
    });
  },
  settings: async (x) => {
    const { settings: s, engine } = await api('GET', '/admin/settings');
    x.innerHTML = `<form class="set"><h2 class="say">Site</h2><div>${field('notice', 'Notice shown at the top of every page', { value: s.notice, attrs: 'maxlength="200"', hint: 'Leave empty to show nothing.' })}${field('support_email', 'Support email', { type: 'email', value: s.support_email })}${check('signups', 'Accept new sign-ups', s.signups === '1')}${check('guests', 'Let guests translate', s.guests === '1')}${check('maintenance', 'Maintenance: pause all translation', s.maintenance === '1')}<h3 class="cap sub">Gemini</h3><p class="small mute">${engine.connected ? 'Connected.' : 'Not connected.'} The key is read from the server's .env file and is never shown here.</p>${field('model', 'Model', { value: s.model, hint: `Leave empty to use the server default. In use: ${esc(engine.model)}.` })}${field('daily_cap', 'Most API calls a day, whole site', { type: 'number', value: s.daily_cap, attrs: 'min="0"' })}<button class="btn" type="submit">Save settings</button></div></form>`;
    form($('form', x), async (d) => { await api('PUT', '/admin/settings', { ...d, ...Object.fromEntries(['signups', 'guests', 'maintenance'].map((k) => [k, k in d ? '1' : '0'])) }); toast('Settings saved'); });
  },
  log: async (x) => {
    const { errors } = await api('GET', '/admin/errors');
    x.innerHTML = errors.length ? `<p><button class="btn danger slim" data-c>Clear log</button></p><div class="scroll" tabindex="0" role="region" aria-label="Errors"><table><thead><tr><th>Time</th><th>Where</th><th>Message</th></tr></thead><tbody>${errors.map((e) => `<tr><td class="nw">${when(e.created_at)}</td><td class="nw">${esc(e.source)}</td><td>${esc(e.message)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="empty say">No errors recorded.</p>';
    const c = $('[data-c]', x); if (c) c.onclick = act(async () => { if (await ask('Clear the error log?', 'Clear log')) { await api('DELETE', '/admin/errors'); views.log(x); } });
  },
};
export const admin = (tab) => ({ html: () => frame(TABS, tab, TABS.find((y) => y[0] === tab)[2], '<div data-x></div>'), mount: (r) => views[tab]($('[data-x]', r)) });
