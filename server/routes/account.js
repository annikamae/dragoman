import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { all, get, run, tx, deleteUser } from '../db.js';
import { HttpError, bad, text, email, oneOf, id, rateLimit } from '../http.js';
import { needUser, publicUser, hashPassword, checkPassword, endSession } from '../auth.js';
import { password } from './auth.js';
import { quota } from './translate.js';
import { TONE_IDS } from '../gemini.js';
import { LANGUAGES } from '../../public/js/languages.js';

export const router = Router();
router.use(needUser);

router.get('/dashboard', (req, res) => {
  const since = Date.now() - 14 * 864e5, u = req.user.id;
  res.json({
    quota: quota(req),
    totals: get('SELECT COUNT(*) requests, COALESCE(SUM(chars),0) chars FROM usage WHERE user_id = ? AND ok = 1', u),
    saved: get('SELECT COUNT(*) n FROM translations WHERE user_id = ? AND fav = 1', u).n,
    // Raw times: the browser groups them into the visitor's own days.
    times: all('SELECT created_at t FROM usage WHERE user_id = ? AND ok = 1 AND created_at > ? LIMIT 8000', u, since).map((r) => r.t),
    recent: all('SELECT * FROM translations WHERE user_id = ? ORDER BY id DESC LIMIT 4', u),
  });
});

router.get('/history', (req, res) => {
  const q = String(req.query.q ?? '').slice(0, 100).replace(/[\\%_]/g, '\\$&');
  const fav = req.query.saved === '1' ? 1 : 0, before = Number(req.query.before) || Number.MAX_SAFE_INTEGER;
  const rows = all(`SELECT * FROM translations WHERE user_id = ? AND fav >= ? AND id < ? AND (input LIKE ? ESCAPE '\\' OR output LIKE ? ESCAPE '\\') ORDER BY id DESC LIMIT 21`,
    req.user.id, fav, before, `%${q}%`, `%${q}%`);
  res.json({ items: rows.slice(0, 20), more: rows.length > 20 });
});
router.put('/history/:id/fav', (req, res) => {
  if (!req.plan.favourites) throw new HttpError(403, 'premium', 'Saving favourites is part of Premium.');
  const r = run('UPDATE translations SET fav = ? WHERE id = ? AND user_id = ?', req.body?.fav ? 1 : 0, id(req), req.user.id);
  if (!r.changes) throw new HttpError(404, 'not_found', 'Not found.');
  res.json({ ok: true });
});
router.delete('/history/:id', (req, res) => {
  if (!run('DELETE FROM translations WHERE id = ? AND user_id = ?', id(req), req.user.id).changes) throw new HttpError(404, 'not_found', 'Not found.');
  res.json({ ok: true });
});
router.delete('/history', (req, res) => { run('DELETE FROM translations WHERE user_id = ?', req.user.id); res.json({ ok: true }); });

const zones = new Set([...Intl.supportedValuesOf('timeZone'), 'UTC', '']);
const sensitive = rateLimit({ max: 10, windowMs: 15 * 6e4, name: 'attempts', key: (r) => r.user.id });

router.put('/profile', async (req, res) => {
  const name = text(req.body, 'name', { max: 60, label: 'Name' }), mail = email(req.body);
  if (mail !== req.user.email) {
    if (!(await checkPassword(String(req.body.current ?? ''), req.user.pass))) throw new HttpError(403, 'credentials', 'Enter your current password to change the email.', { field: 'current' });
    if (get('SELECT 1 FROM users WHERE email = ? AND id <> ?', mail, req.user.id)) throw new HttpError(409, 'exists', 'This email is already in use.', { field: 'email' });
  }
  run('UPDATE users SET name = ?, email = ? WHERE id = ?', name, mail, req.user.id);
  res.json({ user: publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)) });
});
router.put('/settings', (req, res) => {
  const tz = String(req.body?.tz ?? '');
  if (!zones.has(tz)) throw bad('Choose a valid time zone.', 'tz');
  run('UPDATE users SET target = ?, tone = ?, tz = ?, keep_history = ? WHERE id = ?',
    oneOf(req.body, 'target', LANGUAGES.map((l) => l[0])), oneOf(req.body, 'tone', TONE_IDS), tz, req.body.keepHistory ? 1 : 0, req.user.id);
  res.json({ user: publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)) });
});
router.put('/password', sensitive, async (req, res) => {
  const next = password(req.body);
  if (!(await checkPassword(String(req.body.current ?? ''), req.user.pass))) throw new HttpError(403, 'credentials', 'Your current password is incorrect.', { field: 'current' });
  run('UPDATE users SET pass = ? WHERE id = ?', await hashPassword(next), req.user.id);
  run('DELETE FROM sessions WHERE user_id = ? AND id <> ?', req.user.id, req.sessionId);
  res.json({ ok: true });
});
router.get('/export', (req, res) => {
  res.attachment('dragoman-data.json').json({
    profile: publicUser(req.user),
    translations: all('SELECT kind, source, target, tone, input, output, fav, created_at FROM translations WHERE user_id = ?', req.user.id),
    payments: all('SELECT ref, plan, amount_cents, currency, status, created_at FROM payments WHERE user_id = ?', req.user.id),
  });
});
router.delete('/', sensitive, async (req, res) => {
  if (req.user.role === 'admin') throw new HttpError(403, 'forbidden', 'An administrator account cannot be deleted from here.');
  if (!(await checkPassword(String(req.body?.current ?? ''), req.user.pass))) throw new HttpError(403, 'credentials', 'Your password is incorrect.', { field: 'current' });
  deleteUser(req.user.id);
  endSession(req, res);
  res.json({ ok: true });
});

// Billing: a simulated gateway that only accepts published test card numbers.
// The number is checked in memory and dropped; only the last four digits are stored.
const TEST_CARDS = { 4242424242424242: 'paid', 5555555555554444: 'paid', 4000000000000002: 'declined' };
router.get('/billing', (req, res) => res.json({
  quota: quota(req), planUntil: req.user.plan_until,
  plans: all("SELECT * FROM plans WHERE id <> 'guest' ORDER BY price_cents"),
  payments: all('SELECT ref, plan, amount_cents, currency, status, last4, created_at FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 100', req.user.id),
}));
router.post('/billing/checkout', sensitive, (req, res) => {
  const number = String(req.body?.number ?? '').replace(/[\s-]/g, '');
  const status = Object.hasOwn(TEST_CARDS, number) ? TEST_CARDS[number] : null;
  if (!status) throw bad('Payments run in test mode. Use the test card 4242 4242 4242 4242, never a real one.', 'number');
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(req.body.exp ?? '').trim());
  if (!m || +m[1] < 1 || +m[1] > 12 || Date.UTC(2000 + +m[2], +m[1], 1) <= Date.now()) throw bad('Enter a future expiry date as MM/YY.', 'exp');
  if (!/^\d{3,4}$/.test(String(req.body.cvc ?? ''))) throw bad('Enter a 3 or 4 digit security code.', 'cvc');
  const ref = `TEST-${randomBytes(5).toString('hex').toUpperCase()}`;
  tx(() => {
    const u = get('SELECT plan, plan_until FROM users WHERE id = ?', req.user.id);
    if (u.plan === 'premium' && (!u.plan_until || u.plan_until > Date.now() + 7 * 864e5)) throw new HttpError(409, 'already', 'You already have Premium.');
    const p = get("SELECT * FROM plans WHERE id = 'premium'");
    run('INSERT INTO payments (ref, user_id, email, plan, amount_cents, status, last4, created_at) VALUES (?,?,?,?,?,?,?,?)', ref, req.user.id, req.user.email, p.id, p.price_cents, status, number.slice(-4), Date.now());
    if (status === 'paid') run("UPDATE users SET plan = 'premium', plan_until = ? WHERE id = ?", Math.max(Date.now(), u.plan_until ?? 0) + 30 * 864e5, req.user.id);
  });
  if (status === 'declined') throw new HttpError(402, 'declined', 'The test card was declined. Nothing was charged and your plan has not changed.');
  res.json({ ref, user: publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)) });
});
router.post('/billing/downgrade', (req, res) => {
  run("UPDATE users SET plan = 'free', plan_until = NULL WHERE id = ?", req.user.id);
  res.json({ user: publicUser(get('SELECT * FROM users WHERE id = ?', req.user.id)) });
});
