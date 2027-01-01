import { L } from './copy.js';
import { $, $$, esc, num, when, dayKey } from './core.js';
// Columns for one measure over the last 14 days of the visitor's calendar. One hue, tooltip on hover or focus, and the same numbers as a table.
export function days(host, points, label) {
  const sums = new Map(); for (const [t, n] of points) sums.set(dayKey(t), (sums.get(dayKey(t)) ?? 0) + n);
  const list = Array.from({ length: 14 }, (_, i) => { const t = Date.now() - (13 - i) * 864e5; return { t, n: sums.get(dayKey(t)) ?? 0 }; });
  const raw = Math.max(1, ...list.map((d) => d.n)), unit = 10 ** Math.floor(Math.log10(raw)), max = [1, 2, 4, 5, 10].map((m) => m * unit).find((m) => m >= raw);
  const ticks = max < 2 ? [0, max] : [0, max / 2, max], short = (t) => when(t, { day: 'numeric', month: 'short' });
  host.innerHTML = `<figure class="chart"><figcaption class="cap mute">${esc(label)}</figcaption><div class="plot"><div class="grid" aria-hidden="true">${ticks.map((v) => `<span style="bottom:${v / max * 100}%"><i>${num(v)}</i></span>`).join('')}</div>
    <div class="bars">${list.map((d, i) => `<button type="button" aria-label="${esc(`${short(d.t)}: ${num(d.n)}`)}" data-i="${i}"><b style="height:${d.n / max * 100}%;--i:${i}"></b></button>`).join('')}</div><div class="tip" hidden></div></div>
    <div class="xs" aria-hidden="true"><span>${short(list[0].t)}</span><span>${short(list[7].t)}</span><span>${short(list[13].t)}</span></div>
    <details class="asT"><summary class="small u">${L('Show as table')}</summary><table><thead><tr><th>${L('Day')}</th><th class="n">${esc(label)}</th></tr></thead><tbody>${list.map((d) => `<tr><td>${short(d.t)}</td><td class="n">${num(d.n)}</td></tr>`).join('')}</tbody></table></details></figure>`;
  const tip = $('.tip', host);
  const show = (b) => { const d = list[b.dataset.i]; tip.innerHTML = `<strong>${num(d.n)}</strong> <span>${short(d.t)}</span>`; tip.hidden = false; tip.style.left = `${Math.min(92, Math.max(8, (b.offsetLeft + b.offsetWidth / 2) / b.parentElement.offsetWidth * 100))}%`; };
  $$('.bars button', host).forEach((b) => { b.onpointerenter = b.onfocus = () => show(b); b.onpointerleave = b.onblur = () => (tip.hidden = true); });
}
// Shares of a whole as labelled rows.
export function rows(host, items, label) {
  const max = Math.max(1, ...items.map((i) => i[1]));
  host.innerHTML = `<figure class="chart"><figcaption class="cap mute">${esc(label)}</figcaption>${items.length ? `<ul class="hb">${items.map(([k, n]) => `<li><span>${esc(k)}</span><i><b style="width:${n / max * 100}%"></b></i><span class="n">${num(n)}</span></li>`).join('')}</ul>` : '<p class="mute">Nothing yet.</p>'}</figure>`;
}
