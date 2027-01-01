import { $, $$, api, state, esc, icon, iconBtn, toast, copy, num } from './core.js';
import { t, ui } from './i18n.js';
import { LANGUAGES, findLanguage, isRtl, languageName } from './languages.js';

export const TONES = ['neutral', 'formal', 'casual', 'business', 'literary'];
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } } };
export const langLabel = (c) => (c === 'auto' ? t('detect') : findLanguage(c)?.[2] ?? c);

// Language picker: a searchable list that works with the keyboard.
export function picker(host, { value, auto = false, label, onChange }) {
  const uid = `lp${Math.random().toString(36).slice(2, 8)}`;
  host.classList.add('lp');
  host.innerHTML = `<button type="button" class="lp-b" aria-haspopup="listbox" aria-expanded="false"><span class="cap mute">${esc(label)}</span><span class="lp-v"></span></button>
    <div class="lp-pop" hidden><input type="search" class="lp-q" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" role="combobox" aria-expanded="true" aria-controls="${uid}" autocomplete="off" spellcheck="false"><ul id="${uid}" role="listbox" aria-label="${esc(label)}" data-lenis-prevent></ul></div>`;
  const b = $('.lp-b', host), pop = $('.lp-pop', host), q = $('input', host), ul = $('ul', host);
  let cur = value, at = 0, shown = [];
  const paint = () => { $('.lp-v', b).textContent = langLabel(cur); $('.lp-v', b).lang = cur === 'auto' ? ui : cur; };
  const list = () => {
    const s = q.value.trim().toLowerCase(), recent = (store.get('recent') ?? '').split(',').filter(Boolean);
    shown = LANGUAGES.filter((l) => !s || l.some((x) => String(x).toLowerCase().includes(s)));
    if (!s) shown = [...recent.map((c) => findLanguage(c)).filter(Boolean), ...shown.filter((l) => !recent.includes(l[0]))];
    shown = shown.map((l) => l[0]); if (auto && !s) shown.unshift('auto');
    at = Math.max(0, s ? 0 : shown.indexOf(cur));
    ul.innerHTML = shown.length ? shown.map((c, i) => `<li role="option" id="${uid}-${i}" data-c="${c}" aria-selected="${c === cur}"><span lang="${c === 'auto' ? ui : c}">${esc(langLabel(c))}</span>${c === 'auto' ? '' : `<small class="mute">${esc(languageName(c))}</small>`}</li>`).join('') : '<li class="mute none">No language found</li>';
    mark();
  };
  const mark = () => { $$('li', ul).forEach((l, i) => l.classList.toggle('at', i === at)); q.setAttribute('aria-activedescendant', `${uid}-${at}`); $('.at', ul)?.scrollIntoView({ block: 'nearest' }); };
  const open = (o) => {
    pop.hidden = !o; b.setAttribute('aria-expanded', o);
    if (o) { q.value = ''; list(); q.focus(); document.addEventListener('pointerdown', away); } else document.removeEventListener('pointerdown', away);
  };
  const away = (e) => { if (!host.contains(e.target)) open(false); };
  const set = (c, quiet) => {
    cur = c; paint();
    if (c !== 'auto') store.set('recent', [c, ...(store.get('recent') ?? '').split(',').filter((x) => x && x !== c)].slice(0, 5).join(','));
    if (!quiet) onChange?.(c);
  };
  b.onclick = () => open(pop.hidden); q.oninput = list;
  q.onkeydown = (e) => {
    if (e.key === 'ArrowDown') at = Math.min(at + 1, shown.length - 1); else if (e.key === 'ArrowUp') at = Math.max(at - 1, 0);
    else if (e.key === 'Enter') { e.preventDefault(); if (shown[at]) { set(shown[at]); open(false); b.focus(); } return; }
    else if (e.key === 'Escape') { e.stopPropagation(); open(false); b.focus(); return; } else if (e.key === 'Tab') { open(false); return; } else return;
    e.preventDefault(); mark();
  };
  ul.onclick = (e) => { const c = e.target.closest('[data-c]')?.dataset.c; if (c) { set(c); open(false); b.focus(); } };
  paint();
  return { get value() { return cur; }, set };
}

/* Speech */
const BCP = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-BR', ar: 'ar-SA', hi: 'hi-IN', zh: 'zh-CN', 'zh-TW': 'zh-TW', ja: 'ja-JP', ko: 'ko-KR', ru: 'ru-RU', uk: 'uk-UA', sv: 'sv-SE', da: 'da-DK', el: 'el-GR', he: 'he-IL', cs: 'cs-CZ', vi: 'vi-VN', bn: 'bn-IN', ur: 'ur-PK', fa: 'fa-IR', fil: 'fil-PH', no: 'nb-NO' };
const tag = (c) => BCP[c] ?? c;
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition), canSpeak = 'speechSynthesis' in window;
if (canSpeak) speechSynthesis.getVoices();
export function speak(text, code, btn) {
  const s = speechSynthesis, was = btn?.getAttribute('aria-pressed') === 'true';
  s.cancel(); $$('[data-speak][aria-pressed=true]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  if (was) return;
  const base = code.split('-')[0], voices = s.getVoices();
  const voice = voices.find((v) => v.lang.replace('_', '-') === tag(code)) ?? voices.find((v) => v.lang.split(/[-_]/)[0] === base);
  if (voices.length && !voice) return toast(`This device has no ${languageName(code)} voice installed.`);
  const u = new SpeechSynthesisUtterance(text); u.lang = tag(code); if (voice) u.voice = voice; u.rate = .95;
  const end = () => btn?.setAttribute('aria-pressed', 'false'); u.onend = end; u.onerror = end;
  btn?.setAttribute('aria-pressed', 'true'); s.speak(u);
}
function dictate(btn, area, code) {
  if (btn.rec) { btn.rec.stop(); return; }
  const r = (btn.rec = new Recognition()); r.lang = tag(code === 'auto' ? (navigator.language ?? 'en-US') : code); r.interimResults = true; r.continuous = true;
  const before = area.value ? `${area.value.trimEnd()} ` : '';
  r.onresult = (e) => { area.value = (before + [...e.results].map((x) => x[0].transcript).join('')).slice(0, area.maxLength); area.dispatchEvent(new Event('input')); };
  r.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') toast(e.error === 'not-allowed' ? 'Allow microphone access in your browser to speak.' : 'Voice input is not available right now.'); };
  r.onend = () => { btn.rec = null; btn.setAttribute('aria-pressed', 'false'); }; btn.setAttribute('aria-pressed', 'true');
  try { r.start(); } catch { r.onend(); }
}
export async function share(text) {
  if (navigator.share) { try { await navigator.share({ text }); } catch (e) { if (e.name !== 'AbortError') copy(text); } return; }
  const d = document.createElement('dialog'); d.className = 'ask';
  d.innerHTML = `<form method="dialog"><p class="say">${esc(t('share'))}</p><div class="row"><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">WhatsApp</a><a class="btn" target="_blank" rel="noopener" href="https://t.me/share/url?url=%20&text=${encodeURIComponent(text)}">Telegram</a><a class="btn" href="mailto:?body=${encodeURIComponent(text)}">${esc(t('email'))}</a><button class="btn ghost" value="copy">${esc(t('copy'))}</button></div><button class="ico close" aria-label="${esc(t('close'))}">${icon('x')}</button></form>`;
  document.body.append(d); d.onclose = () => { if (d.returnValue === 'copy') copy(text); d.remove(); }; d.showModal();
}
// Used by every tool when a request is refused because of the visitor's plan.
export function showLimit(out, e) {
  const signedIn = Boolean(state.user), act = ['limit', 'too_long', 'premium', 'login_required'].includes(e.code);
  const go = !act || (signedIn && state.quota?.plan === 'premium') ? '' : signedIn ? `<a class="btn slim" href="/pricing">See Premium</a>` : `<a class="btn slim" href="/signup">${esc(t('signup'))}</a>`;
  out.innerHTML = `<div class="stop" role="alert"><p>${esc(e.message)}</p>${go}</div>`;
}
export const quotaText = () => (state.quota ? t('left', { n: num(state.quota.left), m: num(state.quota.limit) }) : '');
export const toneBar = (value) => `<fieldset class="tones"><legend class="cap mute">${t('tone')}</legend>${TONES.map((x) => `<label><input type="radio" name="tone" value="${x}" ${x === value ? 'checked' : ''}><span>${t(x)}</span></label>`).join('')}</fieldset>`;

export function translator(host, { quick = false } = {}) {
  const u = state.user;
  const guess = ui === 'en' ? 'es' : 'en';
  host.innerHTML = `<form class="tr ${quick ? 'quick' : ''}">
    <div class="tr-h"><div data-from></div>${iconBtn('swap', t('swap'), 'data-swap')}<div data-to></div></div>
    <div class="tr-b">
      <div class="pane"><textarea name="text" aria-label="${esc(t('placeholder'))}" placeholder="${esc(t('placeholder'))}" dir="auto" maxlength="${state.quota?.maxChars ?? 500}" spellcheck="true" data-lenis-prevent></textarea>
        <div class="bar"><span>${canListen ? iconBtn('mic', t('speak'), 'data-mic aria-pressed="false"') : ''}${iconBtn('x', t('clear'), 'data-clear hidden')}</span><span class="count mute" data-count></span></div></div>
      <div class="pane out"><div class="res" data-res aria-live="polite" data-lenis-prevent><p class="ph">${esc(t('result'))}</p></div>
        <div class="bar"><span data-acts hidden>${canSpeak ? iconBtn('sound', t('listen'), 'data-speak aria-pressed="false"') : ''}${iconBtn('copy', t('copy'), 'data-copy')}${iconBtn('share', t('share'), 'data-share')}${quick ? '' : iconBtn('heart', t('save'), 'data-fav aria-pressed="false"').replace('class="ico"', 'class="ico heart"')}</span><span class="count mute" data-det></span></div></div>
    </div>
    <div class="tr-f">${quick ? '' : toneBar(u?.tone ?? store.get('tone') ?? 'neutral')}<span class="count mute" data-q></span><button class="btn" type="submit">${t('translate')}</button></div></form>`;
  const f = $('form', host), area = f.elements.text, res = $('[data-res]', f), acts = $('[data-acts]', f), go = $('[type=submit]', f);
  let last = null, run = 0;
  const from = picker($('[data-from]', f), { value: 'auto', auto: true, label: t('from'), onChange: dirs });
  const to = picker($('[data-to]', f), { value: store.get('to') ?? u?.target ?? guess, label: t('to'), onChange: (c) => { store.set('to', c); dirs(); } });
  function dirs() { area.dir = from.value === 'auto' ? 'auto' : isRtl(from.value) ? 'rtl' : 'ltr'; }
  const count = () => { const m = state.quota?.maxChars ?? 500; area.maxLength = m; $('[data-count]', f).textContent = `${num(area.value.length)} / ${num(m)}`; $('[data-clear]', f).hidden = !area.value; $('[data-q]', f).textContent = quotaText(); };
  const onQuota = () => { if (f.isConnected) count(); else removeEventListener('quota', onQuota); }; addEventListener('quota', onQuota);
  const blank = () => { last = null; acts.hidden = true; $('[data-det]', f).textContent = ''; res.removeAttribute('dir'); res.innerHTML = `<p class="ph">${esc(t('result'))}</p>`; };

  async function translate() {
    const text = area.value.trim(); if (!text) { area.focus(); return; }
    const mine = ++run, tone = f.elements.tone?.value ?? 'neutral';
    go.setAttribute('aria-busy', 'true'); res.classList.add('wait');
    try {
      const r = await api('POST', '/translate', { text, from: from.value, to: to.value, tone });
      if (mine !== run || !f.isConnected) return;
      last = { ...r, to: to.value };
      res.dir = isRtl(to.value) ? 'rtl' : 'ltr'; res.lang = to.value;
      const words = r.text.length < 900 ? r.text.split(/(\s+)/) : [r.text]; let i = 0;
      res.innerHTML = `<p>${words.map((w) => (/^\s*$/.test(w) ? esc(w) : `<span class="w" style="--i:${Math.min(i++, 40)}">${esc(w)}</span>`)).join('')}</p>`;
      acts.hidden = false; const fav = $('[data-fav]', f); if (fav) { fav.hidden = !r.id; fav.setAttribute('aria-pressed', 'false'); }
      $('[data-det]', f).textContent = r.engine === 'phrasebook' ? 'From the phrasebook' : from.value === 'auto' && r.detected ? `${t('detected')}: ${langLabel(r.detected)}` : '';
    } catch (e) { if (mine !== run) return; blank(); showLimit(res, e); } finally { if (mine === run) { go.removeAttribute('aria-busy'); res.classList.remove('wait'); } }
  }
  f.onsubmit = (e) => { e.preventDefault(); if (!go.hasAttribute('aria-busy')) translate(); };
  area.oninput = count;
  area.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); f.requestSubmit(); } };
  f.addEventListener('change', (e) => { if (e.target.name === 'tone') { store.set('tone', e.target.value); } });
  f.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('swap' in d) { const a = from.value === 'auto' ? last?.detected || (to.value === guess ? (ui === 'en' ? 'en' : ui) : guess) : from.value, z = to.value; if (!findLanguage(a)) return; from.set(z, true); to.set(findLanguage(a)[0]); if (last) { area.value = last.text.slice(0, area.maxLength); blank(); } dirs(); count(); b.classList.toggle('spun'); }
    if ('clear' in d) { area.value = ''; run++; go.removeAttribute('aria-busy'); res.classList.remove('wait'); blank(); count(); area.focus(); }
    if ('mic' in d) dictate(b, area, from.value);
    if ('speak' in d) speak(last.text, last.to, b);
    if ('copy' in d) copy(last.text);
    if ('share' in d) share(last.text);
    if ('fav' in d) { const on = b.getAttribute('aria-pressed') !== 'true'; try { await api('PUT', `/account/history/${last.id}/fav`, { fav: on }); b.setAttribute('aria-pressed', on); if (on) toast(t('saved')); } catch (x) { toast(x.message); } }
  });
  blank(); count(); dirs();
  const back = quick ? null : sessionStorage.getItem('again');
  if (back) { sessionStorage.removeItem('again'); const a = JSON.parse(back); area.value = a.input; if (findLanguage(a.target)) to.set(a.target, true); count(); }
  return { fill(text) { area.value = text; count(); f.requestSubmit(); } };
}
