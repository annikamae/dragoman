import { L } from '../copy.js';
import { $, $$, api, state, esc, num, money, prose, field, form, toast, when, icon } from '../core.js';
import { t } from '../i18n.js';
import { letters } from '../motion.js';
import { LANGUAGES } from '../languages.js';
import { head } from './tools.js';

const ROWS = [
  ['table', () => t('translate'), '{n} languages, in any direction. Dragoman recognises the one you wrote in.', '/translator'],
  ['columns', 'Choose a tone', 'Neutral, formal, casual, business or literary. The meaning stays, the manner changes.', '/translator'],
  ['gate', 'Documents and images', 'PDF, Word, text files and the words inside photos. Part of Premium.', '/files'],
  ['room', 'Speak and listen', 'Dictate in browsers that support it. Hear any result in a voice from your device.', '/translator'],
  ['wall', () => t('tools'), 'Grammar, rewriting and summaries, without leaving your language.', '/tools'],
  ['pool', () => t('phrases'), 'Courtesies, directions, meals, hotels and emergencies in nine languages.', '/phrases'],
  ['facade', 'Reads both ways', 'Arabic, Hebrew, Persian, Urdu and Pashto run right to left, as they should.', '/translator'],
];
export const features = {
  html: () => `<section class="page">${head(t('features'), L('Everything here serves one aim: that the other person understands you, and likes how you said it.'))}</section>
    <section class="feats">${ROWS.map(([img, h, p, l]) => `<a class="feat" href="${l}"><h2 class="say say-l">${typeof h === 'function' ? h() : L(h)}</h2><p class="mute">${L(p, { n: num(LANGUAGES.length) })}</p><figure><img src="/img/${img}.jpg" alt="" loading="lazy"></figure></a>`).join('')}</section>`,
};

export const pricing = {
  html: () => `<section class="page">${head(t('pricing'), L('Start without an account. Pay only if you translate all day.'))}<div class="plans" id="plans"></div><p class="small mute under">${L('Payments run in test mode. No real card is accepted and nothing is charged.')}</p></section>`,
  async mount(root) {
    const { plans } = await api('GET', '/plans'), mine = state.quota?.plan, tick = (v) => (v ? `<span class="yes">${L('Included')}</span>` : `<span class="mute">${L('Not included')}</span>`);
    $('#plans', root).innerHTML = plans.map((p) => {
      const go = p.id === mine ? `<p class="cap mute now">${L('Your plan')}</p>` : p.id === 'guest' ? `<a class="btn ghost" href="/translator">${t('open')}</a>` : p.id === 'free' ? (state.user ? '' : `<a class="btn" href="/signup">${t('signup')}</a>`) : `<a class="btn" href="${state.user ? '/portal/checkout' : '/signup?next=/portal/checkout'}">${L('Get {n}', { n: esc(p.name) })}</a>`;
      return `<article class="plan ${p.id === 'premium' ? 'dark' : ''}"><h2 class="cap">${esc(p.name)}</h2><p class="name price">${money(p.price_cents)}</p><p class="small mute">${L(p.price_cents ? 'for 30 days, no automatic renewal' : p.id === 'guest' ? 'no account needed' : 'free account')}</p>
        <dl><div><dt>${L('Requests a day')}</dt><dd>${num(p.daily_limit)}</dd></div><div><dt>${L('Characters at a time')}</dt><dd>${num(p.max_chars)}</dd></div><div><dt>${t('history')}</dt><dd>${tick(p.history)}</dd></div><div><dt>${L('Documents and images')}</dt><dd>${tick(p.files)}</dd></div><div><dt>${L('Favourites')}</dt><dd>${tick(p.favourites)}</dd></div><div><dt>${L('Priority support')}</dt><dd>${tick(p.priority)}</dd></div></dl>${go}</article>`;
    }).join('');
  },
};

export const doc = (slug) => ({
  html: () => `<section class="page doc ${slug === 'about' ? 'about' : ''}">${slug === 'about' ? '<figure class="doc-i"><img src="/img/pool.jpg" alt="The Japanese letter a, in stone, beside a pool"></figure>' : ''}<div id="doc"></div></section>`,
  async mount(root) { const p = await api('GET', `/pages/${slug}`); $('#doc', root).innerHTML = `${head(esc(p.title))}<div class="prose">${prose(p.body)}</div>${slug === 'about' ? '' : `<p class="small mute">Last updated ${when(p.updated_at, { dateStyle: 'long' })}</p>`}`; },
});

export const help = {
  html: () => `<section class="page">${head(t('help'), L('Short answers first. If yours is not here, write to us.'))}<div class="field slimq"><label for="fq">${t('search')}</label><input id="fq" type="search"></div><div id="faq"></div><p class="under"><a class="btn" href="/contact">${t('contact')}</a></p></section>`,
  async mount(root) {
    const { faqs } = await api('GET', '/faqs'), box = $('#faq', root);
    const paint = (q = '') => { const f = faqs.filter((x) => `${x.q} ${x.a}`.toLowerCase().includes(q.toLowerCase())); box.innerHTML = f.map((x) => `<details class="qa"><summary><span class="say">${esc(x.q)}</span>${icon('plus')}</summary><div class="prose">${prose(x.a)}</div></details>`).join('') || '<p class="mute">No answer matches that. Try another word, or write to us.</p>'; };
    paint(); $('#fq', root).oninput = (e) => paint(e.target.value.trim());
  },
};

export const contact = {
  html: () => `<section class="page two"><div>${head(t('contact'), L('Tell us what went wrong, or what went right.'))}<p class="mute">${state.site.supportEmail ? `Or write to <a class="u" href="mailto:${esc(state.site.supportEmail)}">${esc(state.site.supportEmail)}</a>.` : ''} ${state.quota?.plan === 'premium' ? 'As a Premium member, your message goes to the top of our list.' : ''}</p></div>
    <form id="c">${field('name', t('name'), { value: state.user?.name, attrs: 'autocomplete="name" maxlength="60" required' })}${field('email', t('email'), { type: 'email', value: state.user?.email, attrs: 'autocomplete="email" required' })}${field('subject', 'Subject', { attrs: 'maxlength="120" required' })}
    <div class="field"><label for="f-body">Message</label><textarea id="f-body" name="body" rows="6" maxlength="4000" required></textarea><p class="err" id="e-body" hidden></p></div><button class="btn" type="submit">${t('send')}</button></form></section>`,
  mount(root) { const f = $('#c', root); form(f, async (d) => { await api('POST', '/contact', d); f.innerHTML = '<p class="say focus">Thank you. Your message has reached us, and we will answer by email.</p>'; }); },
};

export const missing = { html: () => `<section class="page">${head('404', 'This page was lost in translation.')}<p><a class="btn" href="/">Back to the start</a></p></section>` };
