import { Router } from 'express';
import { all, get, run, tx, deleteUser } from '../db.js';
import { HttpError, bad, text, oneOf, int, id } from '../http.js';
import { needAdmin } from '../auth.js';
import { configured, model } from '../gemini.js';

export const router = Router();
router.use(needAdmin);
const gone = (r) => { if (!r.changes) throw new HttpError(404, 'not_found', 'Not found.'); };

router.get('/stats', (_req, res) => {
  const now = Date.now(), day = new Date().setUTCHours(0, 0, 0, 0);
  res.json({
    users: get("SELECT COUNT(*) n FROM users WHERE role = 'user'").n,
    premium: get("SELECT COUNT(*) n FROM users WHERE role = 'user' AND plan = 'premium'").n,
    newUsers: get("SELECT COUNT(*) n FROM users WHERE role = 'user' AND created_at > ?", now - 7 * 864e5).n,
    requests: get('SELECT COUNT(*) n FROM usage WHERE ok = 1').n,
    today: get("SELECT COUNT(*) n, COALESCE(SUM(tokens),0) tokens FROM usage WHERE engine = 'gemini' AND ok = 1 AND created_at >= ?", day),
    tokens: get('SELECT COALESCE(SUM(tokens),0) n FROM usage').n,
    failed: get('SELECT COUNT(*) n FROM usage WHERE ok = 0 AND created_at > ?', now - 7 * 864e5).n,
    avgMs: Math.round(get("SELECT COALESCE(AVG(ms),0) n FROM usage WHERE engine = 'gemini' AND ok = 1 AND created_at > ?", now - 7 * 864e5).n),
    revenue: get("SELECT COALESCE(SUM(amount_cents),0) n FROM payments WHERE status = 'paid'").n,
    unread: get('SELECT (SELECT COUNT(*) FROM messages WHERE read = 0) + (SELECT COUNT(*) FROM feedback WHERE read = 0) n').n,
    cap: Number(get("SELECT value FROM settings WHERE key = 'daily_cap'").value),
    byHour: all('SELECT created_at / 3600000 * 3600000 t, COUNT(*) n FROM usage WHERE ok = 1 AND created_at > ? GROUP BY 1', now - 14 * 864e5),
    byKind: all('SELECT kind, COUNT(*) n FROM usage WHERE ok = 1 GROUP BY kind ORDER BY n DESC'),
    engine: { connected: configured(), model: model() },
  });
});

router.get('/users', (req, res) => {
  const q = `%${String(req.query.q ?? '').slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`;
  const plan = ['free', 'premium'].includes(req.query.plan) ? req.query.plan : '%';
  const page = Math.max(0, Number.parseInt(req.query.page, 10) || 0);
  const where = "FROM users u WHERE (u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\') AND u.plan LIKE ?";
  res.json({
    total: get(`SELECT COUNT(*) n ${where}`, q, q, plan).n,
    users: all(`SELECT u.id, u.name, u.email, u.role, u.plan, u.plan_until, u.blocked, u.created_at, u.last_seen,
      (SELECT COUNT(*) FROM usage x WHERE x.user_id = u.id AND x.ok = 1) requests ${where} ORDER BY u.id DESC LIMIT 20 OFFSET ?`, q, q, plan, page * 20),
  });
});
router.get('/users/:id', (req, res) => {
  const u = get('SELECT id, name, email, role, plan, plan_until, blocked, target, created_at, last_seen FROM users WHERE id = ?', id(req));
  if (!u) throw new HttpError(404, 'not_found', 'Not found.');
  // Counts only. Administrators cannot read what people translate.
  res.json({ ...u, byKind: all('SELECT kind, COUNT(*) n FROM usage WHERE user_id = ? AND ok = 1 GROUP BY kind', u.id),
    payments: all('SELECT ref, amount_cents, currency, status, created_at FROM payments WHERE user_id = ? ORDER BY id DESC LIMIT 20', u.id) });
});
const other = (req) => {
  const n = id(req);
  const u = get('SELECT id, role FROM users WHERE id = ?', n);
  if (!u) throw new HttpError(404, 'not_found', 'Not found.');
  if (u.role === 'admin') throw new HttpError(403, 'forbidden', 'Administrator accounts cannot be changed here.');
  return n;
};
router.patch('/users/:id', (req, res) => {
  const n = other(req);
  tx(() => {
    if ('blocked' in (req.body ?? {})) {
      run('UPDATE users SET blocked = ? WHERE id = ?', req.body.blocked ? 1 : 0, n);
      if (req.body.blocked) run('DELETE FROM sessions WHERE user_id = ?', n);
    }
    if ('plan' in (req.body ?? {})) {
      const p = oneOf(req.body, 'plan', ['free', 'premium']);
      // Premium granted by an administrator has no end date.
      run('UPDATE users SET plan = ?, plan_until = NULL WHERE id = ?', p, n);
    }
  });
  res.json({ ok: true });
});
router.delete('/users/:id', (req, res) => { deleteUser(other(req)); res.json({ ok: true }); });

router.get('/plans', (_req, res) => res.json({ plans: all('SELECT * FROM plans ORDER BY price_cents, daily_limit') }));
router.put('/plans/:id', (req, res) => {
  const b = req.body;
  gone(run('UPDATE plans SET name=?, price_cents=?, daily_limit=?, max_chars=?, files=?, favourites=?, history=?, priority=? WHERE id=?',
    text(b, 'name', { max: 30, label: 'Name' }), req.params.id === 'premium' ? int(b, 'price_cents', { min: 100, max: 1e6, label: 'Price' }) : 0,
    int(b, 'daily_limit', { max: 1e5, label: 'Daily limit' }), int(b, 'max_chars', { min: 50, max: 50000, label: 'Text length' }),
    b.files ? 1 : 0, b.favourites ? 1 : 0, b.history ? 1 : 0, b.priority ? 1 : 0, req.params.id));
  res.json({ ok: true });
});

router.get('/payments', (_req, res) => res.json({ payments: all('SELECT * FROM payments ORDER BY id DESC LIMIT 200') }));
router.post('/payments/:id/refund', (req, res) => {
  tx(() => {
    const p = get('SELECT * FROM payments WHERE id = ?', id(req));
    if (p?.status !== 'paid') throw bad('Only a paid payment can be refunded.');
    run("UPDATE payments SET status = 'refunded' WHERE id = ?", p.id);
    const paid = get("SELECT 1 FROM payments WHERE user_id = ? AND status = 'paid' AND created_at > ?", p.user_id, Date.now() - 30 * 864e5);
    if (p.user_id && !paid) run("UPDATE users SET plan = 'free', plan_until = NULL WHERE id = ?", p.user_id);
  });
  res.json({ ok: true });
});

router.get('/inbox', (_req, res) => res.json({
  messages: all('SELECT * FROM messages ORDER BY read, priority DESC, id DESC LIMIT 200'),
  feedback: all('SELECT f.*, u.name FROM feedback f LEFT JOIN users u ON u.id = f.user_id ORDER BY f.read, f.id DESC LIMIT 200'),
}));
for (const t of ['messages', 'feedback']) {
  router.patch(`/${t}/:id`, (req, res) => { gone(run(`UPDATE ${t} SET read = ? WHERE id = ?`, req.body?.read ? 1 : 0, id(req))); res.json({ ok: true }); });
  router.delete(`/${t}/:id`, (req, res) => { gone(run(`DELETE FROM ${t} WHERE id = ?`, id(req))); res.json({ ok: true }); });
}

const faq = (b) => [text(b, 'q', { max: 200, label: 'Question' }), text(b, 'a', { max: 3000, label: 'Answer' }), int(b, 'sort', { max: 9999, label: 'Order' }), b.published ? 1 : 0];
router.get('/faqs', (_req, res) => res.json({ faqs: all('SELECT * FROM faqs ORDER BY sort, id') }));
router.post('/faqs', (req, res) => { const r = run('INSERT INTO faqs (q, a, sort, published) VALUES (?,?,?,?)', ...faq(req.body)); res.status(201).json({ id: Number(r.lastInsertRowid) }); });
router.put('/faqs/:id', (req, res) => { gone(run('UPDATE faqs SET q=?, a=?, sort=?, published=? WHERE id=?', ...faq(req.body), id(req))); res.json({ ok: true }); });
router.delete('/faqs/:id', (req, res) => { gone(run('DELETE FROM faqs WHERE id = ?', id(req))); res.json({ ok: true }); });

router.get('/pages', (_req, res) => res.json({ pages: all('SELECT * FROM pages ORDER BY slug') }));
router.put('/pages/:slug', (req, res) => {
  gone(run('UPDATE pages SET title=?, body=?, updated_at=? WHERE slug=?', text(req.body, 'title', { max: 120, label: 'Title' }), text(req.body, 'body', { max: 40000, label: 'Text' }), Date.now(), req.params.slug));
  res.json({ ok: true });
});

const RULES = {
  notice: (v) => v.length <= 200, support_email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), signups: (v) => /^[01]$/.test(v), guests: (v) => /^[01]$/.test(v),
  maintenance: (v) => /^[01]$/.test(v), model: (v) => /^(gemini-[a-z0-9.-]{1,60})?$/.test(v), daily_cap: (v) => /^\d{1,6}$/.test(v),
};
router.get('/settings', (_req, res) => res.json({ settings: Object.fromEntries(all('SELECT key, value FROM settings').map((s) => [s.key, s.value])), engine: { connected: configured(), model: model() } }));
router.put('/settings', (req, res) => {
  tx(() => {
    for (const [k, rule] of Object.entries(RULES)) {
      if (!(k in (req.body ?? {}))) continue;
      const v = String(req.body[k]).trim();
      if (!rule(v)) throw bad(`The value for "${k.replaceAll('_', ' ')}" is not valid.`, k);
      run('UPDATE settings SET value = ? WHERE key = ?', v, k);
    }
  });
  res.json({ ok: true });
});
router.get('/errors', (_req, res) => res.json({ errors: all('SELECT * FROM errors ORDER BY id DESC LIMIT 100') }));
router.delete('/errors', (_req, res) => { run('DELETE FROM errors'); res.json({ ok: true }); });
