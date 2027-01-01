import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash, createHmac } from 'node:crypto';
import { promisify } from 'node:util';
import { get, run, plan } from './db.js';
import { HttpError } from './http.js';

const scrypt = promisify(scryptCb);
// Tests use a light cost so the suites stay quick; every other environment gets the full one.
const COST = { N: process.env.NODE_ENV === 'test' ? 1024 : 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const DAY = 864e5;
const SESSION_DAYS = 30;
const SECRET = process.env.APP_SECRET || randomBytes(32).toString('hex');
const COOKIE = 'dragoman_session';

export const sha = (s) => createHash('sha256').update(s).digest('hex');
export const token = () => randomBytes(32).toString('base64url');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(password, salt, 64, COST)).toString('hex')}`;
}
const DUMMY = await hashPassword(token());
// Always does the same work, so response time does not reveal whether an account exists.
export async function checkPassword(password, stored) {
  const [salt, hash] = (stored ?? DUMMY).split(':');
  const actual = await scrypt(password, Buffer.from(salt, 'hex'), 64, COST);
  return timingSafeEqual(actual, Buffer.from(hash, 'hex')) && Boolean(stored);
}

const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' });

export function startSession(res, userId) {
  const t = token();
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  // Only the hash is stored: a leaked database cannot be used to sign in.
  run('INSERT INTO sessions (id, user_id, expires_at) VALUES (?,?,?)', sha(t), userId, Date.now() + SESSION_DAYS * DAY);
  res.cookie(COOKIE, t, { ...cookieOptions(), maxAge: SESSION_DAYS * DAY });
}
export function endSession(req, res) {
  if (req.sessionId) run('DELETE FROM sessions WHERE id = ?', req.sessionId);
  res.clearCookie(COOKIE, cookieOptions());
}

const readCookie = (req) => req.headers.cookie?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);

export function loadUser(req, _res, next) {
  const t = readCookie(req);
  if (t) {
    const now = Date.now(), sid = sha(t);
    const u = get('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ? AND u.blocked = 0', sid, now);
    if (u) {
      if (u.plan === 'premium' && u.plan_until && u.plan_until < now) {
        run("UPDATE users SET plan = 'free', plan_until = NULL WHERE id = ?", u.id);
        Object.assign(u, { plan: 'free', plan_until: null });
      }
      if (!u.last_seen || now - u.last_seen > 6e4) run('UPDATE users SET last_seen = ? WHERE id = ?', now, u.id);
      req.user = u;
      req.sessionId = sid;
    }
  }
  // Guests are counted by a keyed hash of their address. The address itself is never stored.
  req.guest = createHmac('sha256', SECRET).update(String(req.ip)).digest('hex').slice(0, 32);
  req.plan = plan(req.user ? (req.user.role === 'admin' ? 'premium' : req.user.plan) : 'guest');
  next();
}

export function needUser(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'login_required', 'Please log in first.');
  next();
}
export function needAdmin(req, res, next) {
  needUser(req, res, () => {
    if (req.user.role !== 'admin') throw new HttpError(403, 'forbidden', 'This area is for administrators.');
    next();
  });
}

// SameSite=Lax stops most cross-site posts; the origin check closes the rest.
export function sameOrigin(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  let ok = req.headers['x-requested-with'] === 'dragoman';
  if (origin) { try { ok &&= new URL(origin).host === req.headers.host; } catch { ok = false; } }
  if (!ok) throw new HttpError(403, 'bad_origin', 'Request blocked.');
  next();
}

export const publicUser = (u) => u && {
  id: u.id, name: u.name, email: u.email, role: u.role, plan: u.plan, planUntil: u.plan_until,
  target: u.target, tone: u.tone, tz: u.tz, keepHistory: Boolean(u.keep_history), createdAt: u.created_at,
};
