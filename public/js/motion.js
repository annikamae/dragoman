import { gsap } from '/vendor/gsap/index.js';
import { ScrollTrigger } from '/vendor/gsap/ScrollTrigger.js';
import Lenis from '/vendor/lenis/lenis.mjs';
import { $, $$, esc } from './core.js';
gsap.registerPlugin(ScrollTrigger);
export { gsap, ScrollTrigger };
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));

export const lenis = calm ? null : new Lenis({ lerp: .11, anchors: true });
if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add((s) => lenis.raf(s * 1000)); gsap.ticker.lagSmoothing(0); }
export const toTop = () => (lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : scrollTo(0, 0));
export const freeze = (on) => { document.documentElement.classList.toggle('still', on); if (on) lenis?.stop(); else lenis?.start(); };

// Scripts whose letters join up must never be split apart.
const joined = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0fff\u1000-\u109f\u1780-\u17ff]/;
export const letters = (word, tag = 'h2', cls = 'letters name', attrs = '') => {
  const parts = joined.test(word) ? [word] : [...word];
  return `<${tag} class="${cls}" ${joined.test(word) ? '' : 'dir="ltr"'} aria-label="${esc(word)}" data-in ${attrs}>${parts.map((c, i) => `<span aria-hidden="true"><b style="--i:${i}">${c === ' ' ? '&nbsp;' : esc(c)}</b></span>`).join('')}</${tag}>`;
};

const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
export const watch = (root) => $$('.blur, [data-in]', root).forEach((e) => { if (!e.closest('[data-hold]')) seen.observe(e); });

let ctx;
// Each page registers its scroll scenes here so they are removed when the visitor leaves.
export function scenes(fn) { const c = gsap.matchMedia(); c.add({ wide: '(min-width: 901px)', slim: '(max-width: 900px)' }, (x) => { if (!calm) fn(x.conditions); }); ctx = c; }
export function clearScenes() { ctx?.revert(); ctx = null; }

const words = ['Loading', 'Cargando', 'Chargement', 'जारी है', '加载中', 'تحميل', '読み込み中'];
export async function preload(urls) {
  const el = $('#pre');
  let first = true; try { first = !sessionStorage.getItem('met'); sessionStorage.setItem('met', '1'); } catch { /* storage blocked */ }
  if (!first || calm) { el.remove(); return; }
  freeze(true);
  let real = 0, shown = 0, n = 0;
  const load = (u) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u; }).then(() => real++);
  const all = Promise.all([...urls.map(load), document.fonts.ready.then(() => real++)]);
  const spin = setInterval(() => { $('[data-word]', el).textContent = words[++n % words.length]; }, 260);
  const began = performance.now();
  await new Promise((done) => {
    const f = setInterval(() => {
      const age = performance.now() - began, goal = age > 5000 ? 1 : Math.min(real / (urls.length + 1), age / 1300);
      shown += (goal - shown) * .2; if (goal === 1 && shown > .985) shown = 1;
      el.style.setProperty('--p', shown); $('[data-pct]', el).textContent = `${Math.round(shown * 100)}%`;
      if (shown === 1) { clearInterval(f); done(); }
    }, 30);
  });
  clearInterval(spin); all.catch(() => {});
  freeze(false); el.classList.add('done'); setTimeout(() => el.remove(), 1200); await wait(350);
}
export async function wipe(swap) {
  const w = $('#wipe'); if (calm) { await swap(); return; }
  w.className = 'in'; await wait(560);
  try { await swap(); } finally { w.className = 'out'; setTimeout(() => { if (w.className === 'out') w.className = ''; }, 650); }
}
