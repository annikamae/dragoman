// Small helpers shared by every route: typed errors, input validation, rate limiting.
export class HttpError extends Error {
  constructor(status, code, message, extra) { super(message); Object.assign(this, { status, code, extra, expected: true }); }
}
export const bad = (message, field) => new HttpError(400, 'invalid', message, field && { field });

export function text(body, field, { min = 1, max = 200, label = field, trim = true } = {}) {
  let v = body?.[field];
  if (typeof v !== 'string') throw bad(`${label} is required.`, field);
  v = v.replace(/\u0000/g, '');
  if (trim) v = v.trim();
  if (v.length < min) throw bad(min > 1 && v.length ? `${label} needs at least ${min} characters.` : `${label} is required.`, field);
  if (v.length > max) throw bad(`${label} can be at most ${max} characters.`, field);
  return v;
}
export function email(body) {
  const v = text(body, 'email', { max: 254, label: 'Email' }).toLowerCase();
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]{2,}$/.test(v)) throw bad('Enter a valid email address.', 'email');
  return v;
}
export function oneOf(body, field, options, fallback) {
  const v = body?.[field] ?? fallback;
  if (!options.includes(v)) throw bad(`Choose a valid ${field}.`, field);
  return v;
}
export function int(body, field, { min = 0, max = 1e9, label = field } = {}) {
  const v = body?.[field];
  if (!Number.isInteger(v) || v < min || v > max) throw bad(`${label} must be a whole number from ${min} to ${max}.`, field);
  return v;
}
export const id = (req) => {
  const n = Number(req.params.id);
  if (!Number.isSafeInteger(n) || n < 1) throw new HttpError(404, 'not_found', 'Not found.');
  return n;
};

// Fixed-window limiter held in memory. Enough for one process; use a shared store if you run several.
export function rateLimit({ max, windowMs, name, key = (req) => req.ip }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    const k = key(req), now = Date.now();
    let h = hits.get(k);
    if (!h || h.reset < now) hits.set(k, (h = { n: 0, reset: now + windowMs }));
    if (++h.n > max) {
      const wait = Math.ceil((h.reset - now) / 1000);
      res.set('Retry-After', String(wait));
      throw new HttpError(429, 'rate_limited', `Too many ${name}. Try again in ${wait < 90 ? `${wait} seconds` : `${Math.ceil(wait / 60)} minutes`}.`);
    }
    next();
  };
}
