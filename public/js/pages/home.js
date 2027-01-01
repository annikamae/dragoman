import { L } from '../copy.js';
import { $, $$, api, esc, num, money, icon } from '../core.js';
import { t, ui } from '../i18n.js';
import { letters, scenes, gsap } from '../motion.js';
import { translator, TONES } from '../translator.js';
import { LANGUAGES } from '../languages.js';

const WORD = [['targumannu', 'Akkadian', ''], ['تَرْجُمان', 'Arabic', 'tarjumān'], ['δραγουμάνος', 'Greek', 'dragoumanos'], ['dragomanno', 'Italian', ''], ['drogman', 'French', ''], ['dragoman', 'English', '']];
const SAMPLE = {
  neutral: ['¿Puede enviarme el documento?', 'Plain and polite. Right for almost anyone.'], formal: ['¿Sería tan amable de enviarme el documento?', 'For an office, an elder, a first letter.'],
  casual: ['¿Me pasas el documento?', 'For a friend who already knows which one.'], business: ['Le agradecería que me enviara el documento.', 'Courteous, with a deadline behind it.'],
  literary: ['¿Tendría la bondad de hacer llegar a mis manos ese documento?', 'For a character who owns a velvet jacket.'],
};
const CARDS = [
  ['gate', 'Files and pictures', 'Hand over the whole page', 'PDF, Word, a photographed menu. Dragoman reads it and gives you the text in your language.', '/files'],
  ['room', 'Voice', 'Say it out loud', 'Speak instead of typing, then listen to how the answer should sound.', '/translator'],
  ['wall', 'Writing', 'Put it better', 'Correct the grammar, rewrite a stiff paragraph, or shorten a long one, in its own language.', '/tools'],
];
const own = LANGUAGES.map((l) => `<span lang="${l[0]}">${esc(l[2])}</span>`);

export default {
  images: ['/img/facade.jpg', '/img/room.jpg'],
  html: () => `
  <section class="hero dark" data-tone="dark"><div class="hero-pin">
    <div class="hero-l"><div class="cols"></div><i class="leaf" style="left:-4%;top:22%"></i>
      <div class="hero-c">
        ${letters('DRAGOMAN', 'h1', 'rise name hero-n', 'data-hold')}
        <figure class="hero-i" data-hold><img src="/img/room.jpg" alt="The Arabic letter ayn carved in stone, in a lamplit room"></figure>
        <div class="hero-t light blur" data-hold style="--d:.35s" id="quick"></div>
        <p class="cap hero-s blur" data-hold style="--d:.5s">${esc(t('tagline'))}</p>
      </div></div>
    <figure class="hero-f"><img src="/img/facade.jpg" alt="A stone facade whose windows each hold a letter from a different alphabet"></figure>
    <p class="say say-l hero-q">${esc(t('heroline'))}</p>
  </div></section>

  <section class="band dark" data-tone="dark"><div class="cols"></div>
    ${letters(`${LANGUAGES.length} LANGUAGES`, 'h2', 'letters name big')}
    <div class="cards">${CARDS.map(([img, k, h, p, href], i) => `<article class="tile blur" style="--d:${i * .12}s"><a href="${href}"><img src="/img/${img}.jpg" alt="" loading="lazy"><div class="tile-t"><p class="cap">${L(k)}</p><h3 class="say">${L(h)}</h3></div></a>
      <button class="ico tile-b" aria-expanded="false" aria-label="${esc(L(k))}">${icon('plus')}</button><div class="tile-x"><p>${L(p)}</p></div></article>`).join('')}</div>
  </section>

  <section class="names" aria-label="Languages" data-tone="auto">${[own.slice(0, 26), own.slice(26, 52), own.slice(52)].map((r, i) => `<p class="names-r" data-dir="${i % 2 ? 1 : -1}">${r.join('')}</p>`).join('')}</section>

  <section class="word" data-tone="dark"><div class="word-pin"><figure><img src="/img/pool.jpg" alt="The Japanese letter a, in stone, reflected in a courtyard pool" loading="lazy"></figure>
    <div class="word-card light"><p class="small mute">${L('How the word travelled')}</p>
      <div class="word-w">${WORD.map(([w, l, r], i) => `<div class="${i ? '' : 'on'}"><p class="word-b" dir="auto">${w}</p><p class="small mute">${l}${r ? `, ${r}` : ''}</p></div>`).join('')}</div>
      <div class="word-l" aria-hidden="true">${WORD.map(() => '<i></i>').join('')}</div>
      <p class="say">${L('A dragoman was an interpreter. The word itself was passed from one language to the next until it reached this page.')}</p></div></div></section>

  <section class="tone dark" data-tone="dark"><img class="tone-i" src="/img/columns.jpg" alt="" loading="lazy">
    <div class="tone-l"><p class="cap">Could you send me the document?</p><div class="tone-o" aria-live="polite"><p class="say say-l" lang="es"></p><p class="mute"></p></div></div>
    <div class="tone-r" role="group" aria-label="${esc(t('tone'))}">${TONES.map((x, i) => `<button type="button" data-t="${x}" aria-pressed="${!i}"><span class="say say-l">${t(x)}</span>${icon('plus')}</button>`).join('')}</div></section>

  <section class="band plans-s" data-tone="auto"><div class="cols"></div><i class="leaf" style="right:0;top:6%"></i>
    ${letters(t('pricing').toUpperCase(), 'h2', 'letters name big soft')}
    <div class="stats" data-plans></div>
    <p class="mid"><a class="btn" href="/pricing">${L('Compare plans')}</a></p></section>`,

  async mount(root) {
    translator($('#quick', root), { quick: true });
    const hero = $$('[data-hold]', root); setTimeout(() => hero.forEach((e) => e.classList.add('in')), 60);

    const say = $('.tone-o', root);
    const show = (k) => { $$('[data-t]', root).forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === k)); say.classList.remove('go'); void say.offsetWidth; say.children[0].textContent = SAMPLE[k][0]; say.children[1].textContent = SAMPLE[k][1]; say.classList.add('go'); };
    show('neutral');
    $$('[data-t]', root).forEach((b) => { b.onclick = () => show(b.dataset.t); b.onpointerenter = (e) => { if (e.pointerType === 'mouse' && b.ariaPressed !== 'true') show(b.dataset.t); }; });
    $$('.tile-b', root).forEach((b) => (b.onclick = () => b.setAttribute('aria-expanded', b.closest('.tile').classList.toggle('open'))));

    const words = $$('.word-w > div', root), dots = $$('.word-l i', root);
    const step = (p) => { const n = Math.min(words.length - 1, Math.floor(p * words.length)); words.forEach((w, i) => w.classList.toggle('on', i === n)); dots.forEach((d, i) => d.classList.toggle('on', i <= n)); };
    step(0);

    scenes(({ wide }) => {
      if (wide) {
        // The narrow strip of facade opens until it is the whole view, then the sentence comes into focus.
        const x = document.documentElement.dir === 'rtl' ? 'inset(0% 66.66% 0% 0%)' : 'inset(0% 0% 0% 66.66%)';
        gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: .6 } })
          .fromTo('.hero-f', { clipPath: x }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power1.inOut', duration: 1 }, 0)
          .fromTo('.hero-f img', { scale: 1.16, xPercent: 6 }, { scale: 1, xPercent: 0, ease: 'power1.inOut', duration: 1.5 }, 0)
          .to('.hero-c', { xPercent: -12, ease: 'power1.in', duration: 1 }, 0)
          .fromTo('.hero-q', { autoAlpha: 0, filter: 'blur(16px)', y: 30 }, { autoAlpha: 1, filter: 'blur(0px)', y: 0, duration: .4 }, .95)
          .to({}, { duration: .35 });
      }
      gsap.fromTo('.tile img', { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.cards', scrub: true } });
      $$('.names-r', root).forEach((r) => { const d = +r.dataset.dir; gsap.fromTo(r, { xPercent: d < 0 ? 0 : -30 }, { xPercent: d < 0 ? -30 : 0, ease: 'none', scrollTrigger: { trigger: '.names', scrub: .8 } }); });
      gsap.timeline({ scrollTrigger: { trigger: '.word', start: 'top top', end: 'bottom bottom', scrub: .4, onUpdate: (s) => step(s.progress) } }).fromTo('.word figure img', { scale: 1.14 }, { scale: 1, ease: 'none' });
      gsap.from('.word-card', { yPercent: 40, ease: 'none', scrollTrigger: { trigger: '.word', start: 'top 70%', end: 'top top', scrub: .6 } });
      gsap.fromTo('.tone-i', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.tone', scrub: true } });
    });

    const { plans } = await api('GET', '/plans'); if (!root.isConnected) return;
    const g = plans.find((p) => p.id === 'guest'), p = plans.find((x) => x.id === 'premium');
    $('[data-plans]', root).innerHTML = [['Requests a day', g.daily_limit, p.daily_limit], ['Characters at a time', g.max_chars, p.max_chars]].map(([l, a, b]) => `<div><p class="cap mute">${L(l)}</p><p class="stat"><small>${L('from')}</small><span class="name">${num(a)}</span></p><p class="stat"><small>${L('up to')}</small><span class="name">${num(b)}</span></p></div>`).join('')
      + `<div><p class="cap mute">A month</p><p class="stat"><small>${L('from')}</small><span class="name">${money(0)}</span></p><p class="stat"><small>${L('up to')}</small><span class="name">${money(p.price_cents)}</span></p></div>`;
  },
};
