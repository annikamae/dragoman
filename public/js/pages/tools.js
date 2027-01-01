import { L } from '../copy.js';
import { $, $$, api, state, esc, icon, iconBtn, copy, toast, num, field } from '../core.js';
import { t, ui } from '../i18n.js';
import { letters } from '../motion.js';
import { translator, toneBar, picker, showLimit, quotaText, speak, canSpeak, share, langLabel } from '../translator.js';
import { PHRASES, PHRASE_LANGS, TOPICS } from '../phrases.js';
import { isRtl } from '../languages.js';

const head = (title, text) => `<div class="head">${letters(title.toUpperCase(), 'h1', 'rise name')}${text ? `<p class="say blur">${text}</p>` : ''}</div>`;
const tabs = (on) => `<nav class="tabs cap" aria-label="Tools">${[['/translator', 'translator'], ['/files', 'files'], ['/tools', 'tools'], ['/phrases', 'phrases']].map(([h, k]) => `<a href="${h}" ${k === on ? 'aria-current="page"' : ''}>${t(k)}</a>`).join('')}</nav>`;

export const translatorPage = {
  html: () => `<section class="page">${tabs('translator')}${head(t('translator'))}<div id="tr"></div><div class="under"><p class="small mute">${L('Results come from Google Gemini and can contain mistakes. Do not enter private or company information.')}</p></div></section>`,
  mount: (root) => void translator($('#tr', root)),
};

export const writing = {
  html: () => `<section class="page">${tabs('tools')}${head(t('tools'), L('Your own words, in the same language, put a little better.'))}
    <form class="tr" id="w"><div class="modes" role="radiogroup" aria-label="Tool">${['grammar', 'rewrite', 'summarise'].map((m, i) => `<label><input type="radio" name="mode" value="${m}" ${i ? '' : 'checked'}><span class="say">${t(m)}</span></label>`).join('')}</div>
    <div class="tr-b"><div class="pane"><textarea name="text" dir="auto" maxlength="${state.quota?.maxChars ?? 500}" placeholder="${esc(t('placeholder'))}" aria-label="${esc(t('placeholder'))}" data-lenis-prevent></textarea><div class="bar"><span></span><span class="count mute" data-count></span></div></div>
    <div class="pane out"><div class="res" data-res aria-live="polite" dir="auto" data-lenis-prevent></div><div class="bar"><span data-acts hidden>${iconBtn('copy', t('copy'), 'data-copy')}${iconBtn('share', t('share'), 'data-share')}</span><span class="count mute" data-note></span></div></div></div>
    <div class="tr-f">${toneBar('neutral')}<span class="count mute" data-q></span><button class="btn" type="submit">${t('grammar')}</button></div></form></section>`,
  mount(root) {
    const f = $('#w', root), b = $('[type=submit]', f), res = $('[data-res]', f); let out = '';
    const sync = () => { const m = f.elements.mode.value; b.textContent = t(m); $('.tones', f).disabled = m === 'grammar'; $('[data-count]', f).textContent = `${num(f.elements.text.value.length)} / ${num(state.quota.maxChars)}`; $('[data-q]', f).textContent = quotaText(); };
    f.oninput = sync; sync(); res.innerHTML = `<p class="ph">${L('The result appears here')}</p>`;
    $('[data-copy]', f).onclick = () => copy(out); $('[data-share]', f).onclick = () => share(out);
    f.onsubmit = async (e) => {
      e.preventDefault(); if (b.hasAttribute('aria-busy')) return; if (!f.elements.text.value.trim()) return f.elements.text.focus();
      b.setAttribute('aria-busy', 'true'); res.classList.add('wait');
      try { const r = await api('POST', '/assist', { text: f.elements.text.value, mode: f.elements.mode.value, tone: f.elements.tone.value || 'neutral' }); out = r.text; res.innerHTML = `<p class="focus">${esc(out)}</p>`; $('[data-acts]', f).hidden = false; $('[data-note]', f).textContent = r.note; } catch (x) { $('[data-acts]', f).hidden = true; $('[data-note]', f).textContent = ''; showLimit(res, x); }
      b.removeAttribute('aria-busy'); res.classList.remove('wait'); sync();
    };
  },
};

export const files = {
  html: () => `<section class="page">${tabs('files')}${head(t('files'), L('Drop in a file or a photo. You get its text back in your language.'))}
    <form class="tr" id="d"><div class="tr-h one"><div data-to></div></div>
    <label class="drop" data-drop><input type="file" accept=".pdf,.docx,.txt,.md,.csv,.srt,image/png,image/jpeg,image/webp"><span class="drop-i">${icon('plus')}</span><span class="say" data-name>${L('Choose a file, or drop it here')}</span><span class="small mute">${L('PDF, Word, text, PNG, JPEG or WebP, up to 8 MB')}</span><img alt="" hidden></label>
    <div class="tr-f">${toneBar('neutral')}<span class="count mute" data-q>${esc(quotaText())}</span><button class="btn" type="submit" disabled>${t('translate')}</button></div>
    <div data-out></div></form></section>`,
  mount(root) {
    const f = $('#d', root), inp = $('input[type=file]', f), drop = $('[data-drop]', f), b = $('[type=submit]', f), out = $('[data-out]', f), img = $('img', drop); let file = null, url;
    const to = picker($('[data-to]', f), { value: state.user?.target ?? (ui === 'en' ? 'es' : ui), label: t('to') });
    if (!state.quota?.files) showLimit(out, { code: 'premium', message: 'Document and image translation is part of Premium.' });
    const pick = (x) => { if (!x) return; if (x.size > 8 * 1024 * 1024) return toast('Files can be up to 8 MB.'); file = x; $('[data-name]', f).textContent = x.name; URL.revokeObjectURL(url); img.hidden = !x.type.startsWith('image/'); if (!img.hidden) img.src = url = URL.createObjectURL(x); b.disabled = !state.quota?.files; };
    inp.onchange = () => pick(inp.files[0]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); pick(e.dataTransfer.files[0]); };
    f.onsubmit = async (e) => {
      e.preventDefault(); if (!file || b.hasAttribute('aria-busy')) return; b.setAttribute('aria-busy', 'true'); const code = to.value;
      try {
        const r = await api('POST', `/translate-file?${new URLSearchParams({ to: code, tone: f.elements.tone.value, name: file.name })}`, undefined, { raw: file });
        out.innerHTML = `<div class="tr-b"><div class="pane"><p class="cap mute pad">${esc(langLabel(r.detected))}</p><div class="res long" dir="auto" data-lenis-prevent><p>${esc(r.original)}</p></div></div><div class="pane out"><p class="cap mute pad">${esc(langLabel(code))}</p><div class="res long" dir="${isRtl(code) ? 'rtl' : 'ltr'}" lang="${code}" data-lenis-prevent><p class="focus">${esc(r.text)}</p></div><div class="bar"><span>${iconBtn('copy', t('copy'), 'data-c')}${iconBtn('down', 'Download as text', 'data-d')}</span></div></div></div>`;
        $('[data-c]', out).onclick = () => copy(r.text);
        $('[data-d]', out).onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', r.text], { type: 'text/plain' })); a.download = `${file.name.replace(/\.[^.]+$/, '')}.${code}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
        $('[data-q]', f).textContent = quotaText();
      } catch (x) { showLimit(out, x); }
      b.removeAttribute('aria-busy');
    };
  },
};

export const phrases = {
  html: () => `<section class="page">${tabs('phrases')}${head(t('phrases'), L('Sixteen sentences that solve most of a journey. Press one to hear it.'))}
    <div class="ph-h"><label><span class="cap mute">${t('from')}</span>${sel('a')}</label><label><span class="cap mute">${t('to')}</span>${sel('b')}</label></div><div id="ph"></div></section>`,
  mount(root) {
    const [a, b] = $$('select', root); a.value = PHRASE_LANGS.includes(ui) ? ui : 'en'; b.value = a.value === 'ja' ? 'en' : 'ja';
    const paint = () => {
      $('#ph', root).innerHTML = Object.entries(TOPICS).map(([k, name]) => `<section class="topic"><h2 class="cap">${name}</h2><ul>${PHRASES.map((p, i) => (p.topic !== k ? '' : `<li><button type="button" data-i="${i}" data-speak aria-pressed="false"><span class="mute small" lang="${a.value}" dir="auto">${esc(p.text[a.value])}</span><span class="say" lang="${b.value}" dir="${isRtl(b.value) ? 'rtl' : 'ltr'}">${esc(p.text[b.value])}</span>${p.say[b.value] ? `<span class="small mute it" lang="en">${esc(p.say[b.value])}</span>` : ''}${canSpeak ? icon('sound') : ''}</button>${iconBtn('copy', `${t('copy')}: ${p.text[b.value]}`, `data-k="${i}"`)}</li>`)).join('')}</ul></section>`).join('');
    };
    a.onchange = b.onchange = paint; paint();
    $('#ph', root).onclick = (e) => { const s = e.target.closest('[data-i]'), c = e.target.closest('[data-k]'); if (c) copy(PHRASES[c.dataset.k].text[b.value]); else if (s) { if (canSpeak) speak(PHRASES[s.dataset.i].text[b.value], b.value, s); else copy(PHRASES[s.dataset.i].text[b.value]); } };
  },
};
function sel(n) { return `<select class="sel" name="${n}">${PHRASE_LANGS.map((c) => `<option value="${c}">${langLabel(c)}</option>`).join('')}</select>`; }
export { head };
