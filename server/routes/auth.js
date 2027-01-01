import { Router } from 'express';
import { get, run, setting, tx } from '../db.js';
import { HttpError, bad, text, email, rateLimit } from '../http.js';
import { hashPassword, checkPassword, startSession, endSession, publicUser, sha, token } from '../auth.js';
import { isLanguage } from '../../public/js/languages.js';

export const router = Router();
const scale = Number(process.env.AUTH_RATE_SCALE) || 1;
const limit = (max, min, name, key) => rateLimit({ max: max * scale, windowMs: min * 6e4, name, key });
const perEmail = (r) => String(r.body?.email ?? '').trim().toLowerCase().slice(0, 254);

export const password = (body, field = 'password') => text(body, field, { min: 10, max: 128, label: 'Password', trim: false });

router.post('/signup', limit(10, 60, 'sign-ups'), async (req, res) => {
  if (setting('signups') !== '1') throw new HttpError(403, 'closed', 'New sign-ups are closed at the moment.');
  const name = text(req.body, 'name', { max: 60, label: 'Name' });
  const mail = email(req.body);
  const pass = password(req.body);
  if (pass.toLowerCase().includes(mail.split('@')[0]) && mail.split('@')[0].length > 3) throw bad('Choose a password that does not contain your email.', 'password');
  const target = isLanguage(req.body.target) ? req.body.target : 'es';
  const hash = await hashPassword(pass);
  if (get('SELECT 1 FROM users WHERE email = ?', mail)) throw new HttpError(409, 'exists', 'An account with this email already exists.', { field: 'email' });
  const { lastInsertRowid } = run('INSERT INTO users (name, email, pass, target, created_at) VALUES (?,?,?,?,?)', name, mail, hash, target, Date.now());
  startSession(res, lastInsertRowid);
  res.status(201).json({ user: publicUser(get('SELECT * FROM users WHERE id = ?', lastInsertRowid)) });
});

router.post('/login', limit(30, 15, 'attempts'), limit(8, 15, 'attempts for this account', perEmail), async (req, res) => {
  const mail = email(req.body);
  const u = get('SELECT * FROM users WHERE email = ?', mail);
  const ok = await checkPassword(text(req.body, 'password', { max: 128, label: 'Password', trim: false }), u?.pass);
  if (!ok) throw new HttpError(401, 'credentials', 'Email or password is incorrect.');
  if (u.blocked) throw new HttpError(403, 'blocked', 'This account has been blocked. Contact us if you think this is a mistake.');
  startSession(res, u.id);
  res.json({ user: publicUser(u) });
});

router.post('/logout', (req, res) => { endSession(req, res); res.json({ ok: true }); });

router.post('/forgot', limit(10, 60, 'reset requests'), limit(3, 60, 'reset requests', perEmail), (req, res) => {
  const mail = email(req.body);
  const u = get('SELECT id FROM users WHERE email = ? AND blocked = 0', mail);
  if (u) {
    const t = token();
    run('DELETE FROM resets WHERE user_id = ? OR expires_at < ?', u.id, Date.now());
    run('INSERT INTO resets (id, user_id, expires_at) VALUES (?,?,?)', sha(t), u.id, Date.now() + 36e5);
    // No mail service is connected. The link goes to the server console; send it by email here in production.
    console.log(`[mail] password reset for user ${u.id}: ${process.env.PUBLIC_URL || `http://localhost:${process.env.PORT || 3000}`}/reset#${t}`);
  }
  // Same answer either way, so the form cannot be used to find out who has an account.
  res.json({ ok: true });
});

router.post('/reset', limit(20, 60, 'attempts'), async (req, res) => {
  const t = sha(text(req.body, 'token', { max: 100, label: 'Reset link' }));
  const hash = await hashPassword(password(req.body));
  tx(() => {
    const r = get('SELECT user_id FROM resets WHERE id = ? AND expires_at > ?', t, Date.now());
    if (!r) throw new HttpError(400, 'expired', 'This reset link has expired or was already used. Request a new one.');
    run('UPDATE users SET pass = ? WHERE id = ?', hash, r.user_id);
    run('DELETE FROM resets WHERE user_id = ?', r.user_id);
    run('DELETE FROM sessions WHERE user_id = ?', r.user_id);
  });
  res.json({ ok: true });
});
