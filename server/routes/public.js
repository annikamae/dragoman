import { Router } from 'express';
import { all, get, run, setting } from '../db.js';
import { HttpError, text, email, int, rateLimit } from '../http.js';
import { publicUser } from '../auth.js';
import { configured } from '../gemini.js';
import { quota } from './translate.js';

export const router = Router();
router.get('/session', (req, res) => res.json({
  user: publicUser(req.user) ?? null, quota: quota(req), engine: configured(),
  site: { notice: setting('notice'), supportEmail: setting('support_email'), signups: setting('signups') === '1' },
}));
router.get('/plans', (_req, res) => res.json({ plans: all('SELECT * FROM plans ORDER BY price_cents, daily_limit') }));
router.get('/faqs', (_req, res) => res.json({ faqs: all('SELECT id, q, a FROM faqs WHERE published = 1 ORDER BY sort, id') }));
router.get('/pages/:slug', (req, res) => {
  const p = get('SELECT * FROM pages WHERE slug = ?', req.params.slug);
  if (!p) throw new HttpError(404, 'not_found', 'Page not found.');
  res.json(p);
});
const inbox = rateLimit({ max: 5, windowMs: 36e5, name: 'messages' });
router.post('/contact', inbox, (req, res) => {
  run('INSERT INTO messages (user_id, name, email, subject, body, priority, created_at) VALUES (?,?,?,?,?,?,?)', req.user?.id ?? null,
    text(req.body, 'name', { max: 60, label: 'Name' }), email(req.body), text(req.body, 'subject', { max: 120, label: 'Subject' }),
    text(req.body, 'body', { min: 10, max: 4000, label: 'Message' }), req.user && req.plan.priority ? 1 : 0, Date.now());
  res.status(201).json({ ok: true });
});
router.post('/feedback', inbox, (req, res) => {
  run('INSERT INTO feedback (user_id, rating, body, created_at) VALUES (?,?,?,?)', req.user?.id ?? null,
    int(req.body, 'rating', { min: 1, max: 5, label: 'Rating' }), text(req.body, 'body', { min: 0, max: 2000, label: 'Comment' }), Date.now());
  res.status(201).json({ ok: true });
});
