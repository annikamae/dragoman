import { ui, t } from './i18n.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export const state = { user: null, quota: null, engine: false, site: {} };

export async function api(method, path, body, { raw } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers: { 'x-requested-with': 'dragoman', ...(raw || body === undefined ? {} : { 'content-type': 'application/json' }) }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
  } catch { throw Object.assign(new Error('You seem to be offline. Check your connection and try again.'), { code: 'offline' }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error?.message ?? 'Something went wrong. Please try again.'), { status: res.status, ...data.error });
  if (data.quota) { state.quota = data.quota; dispatchEvent(new Event('quota')); }
  return data;
}
export const refresh = async () => Object.assign(state, await api('GET', '/session'));

// Dates follow the visitor: their language, and the time zone of their device unless they chose another.
const locale = () => (navigator.languages?.find((l) => l.split('-')[0] === ui) ?? ui);
const zone = () => state.user?.tz || undefined;
export const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
export const when = (ms, o = { dateStyle: 'medium', timeStyle: 'short' }) => (ms ? new Intl.DateTimeFormat(locale(), { timeZone: zone(), ...o }).format(ms) : 'Never');
export const day = (ms) => when(ms, { dateStyle: 'medium' });
export const dayKey = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: zone() }).format(ms);
export const num = (n) => new Intl.NumberFormat(locale()).format(n);
export const money = (c, currency = 'USD') => new Intl.NumberFormat(locale(), { style: 'currency', currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: c % 100 ? 2 : 0 }).format(c / 100);

export function toast(msg) {
  const e = document.createElement('div'); e.className = 'toast'; e.textContent = msg; $('#toasts').replaceChildren(e);
  setTimeout(() => e.remove(), Math.max(3200, msg.length * 75));
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); } catch {
    const a = Object.assign(document.createElement('textarea'), { value: text }); document.body.append(a); a.select(); document.execCommand('copy'); a.remove();
  }
  toast(t('copied'));
}
const I = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3"/>', sound: '<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>', stop: '<path d="M7 7h10v10H7z"/>',
  copy: '<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>', share: '<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>', heart: '<path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 6-8 11-8 11z"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  swap: '<path d="M4 9h15l-4-4M20 15H5l4 4"/>', plus: '<path d="M12 6v12M6 12h12"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>', talk: '<path d="M4 5h16v11H11l-4 4v-4H4z"/>', down: '<path d="M12 5v14M7 14l5 5 5-5"/>',
};
export const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
export const iconBtn = (n, label, attrs = '') => `<button type="button" class="ico" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icon(n)}</button>`;

// A little Markdown for pages edited in the admin portal. Everything is escaped first.
export function prose(src) {
  const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, '<a href="$2">$1</a>');
  return src.trim().split(/\n\s*\n/).map((b) => {
    const [first, ...rest] = b.split('\n');
    if (first.startsWith('## ')) return `<h2>${inline(first.slice(3))}</h2>${rest.length ? blockOf(rest) : ''}`;
    return blockOf([first, ...rest]);
  }).join('');
  function blockOf(lines) {
    return lines.every((l) => l.startsWith('- ')) ? `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>` : `<p>${lines.map(inline).join('<br>')}</p>`;
  }
}
export const field = (name, label, { type = 'text', value = '', hint = '', attrs = '' } = {}) => `<div class="field"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" ${attrs}>${hint ? `<p class="hint">${hint}</p>` : ''}<p class="err" id="e-${name}" hidden></p></div>`;

// Wires a form: shows progress, puts server messages next to the field they belong to.
export function form(el, submit) {
  el.noValidate = true;
  el.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    $$('.err', el).forEach((e) => (e.hidden = true)); $$('[aria-invalid]', el).forEach((e) => e.removeAttribute('aria-invalid'));
    const b = $('[type=submit]', el); b.disabled = true; b.setAttribute('aria-busy', 'true');
    try { await submit(Object.fromEntries(new FormData(el)), el); } catch (e) {
      const f = e.field && el.elements[e.field], out = e.field && $(`#e-${e.field}`, el);
      if (out) { out.textContent = e.message; out.hidden = false; f.setAttribute('aria-invalid', 'true'); f.setAttribute('aria-describedby', out.id); f.focus(); } else toast(e.message);
    } finally { b.disabled = false; b.removeAttribute('aria-busy'); }
  });
}
export function ask(message, action = 'Delete') {
  return new Promise((done) => {
    const d = document.createElement('dialog'); d.className = 'ask';
    d.innerHTML = `<form method="dialog"><p class="say">${esc(message)}</p><div class="row"><button class="btn danger" value="yes">${esc(action)}</button><button class="btn ghost" value="no" autofocus>Cancel</button></div></form>`;
    document.body.append(d); d.addEventListener('close', () => { done(d.returnValue === 'yes'); d.remove(); }); d.showModal();
  });
}
