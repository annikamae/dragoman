import { createServer } from 'node:http';
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
process.env.APP_SECRET = 'test';
process.env.AUTH_RATE_SCALE = '50';
process.env.RATE_PER_MINUTE = '500';
process.env.RATE_GLOBAL = '5000';

// A stand-in for the Gemini Interactions API that records what it receives.
export const seen = [];
export const fake = { reply: null, status: 200 };
const gemini = createServer((req, res) => {
  let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
    const body = JSON.parse(b); seen.push({ url: req.url, key: req.headers['x-goog-api-key'], body });
    const reply = fake.reply ?? { detected_language: 'en', translation: 'hola', original_text: 'hello', result: 'fixed', note: 'ok' };
    res.writeHead(fake.status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(fake.status === 200
      ? { status: 'completed', steps: [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(reply) }] }], usage: { total_tokens: 42 } }
      : { error: { message: 'quota exceeded for key SECRET-KEY' } }));
  });
});
await new Promise((r) => gemini.listen(0, '127.0.0.1', r));
process.env.GEMINI_BASE_URL = `http://127.0.0.1:${gemini.address().port}`;
process.env.GEMINI_API_KEY = 'SECRET-KEY';

const { app } = await import('../server/app.js');
const store = await import('../server/db.js');
const { hashPassword } = await import('../server/auth.js');
export const { db, get, all, run } = store;
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
export const base = `http://127.0.0.1:${server.address().port}`;
export const close = () => { server.close(); server.closeAllConnections(); gemini.close(); gemini.closeAllConnections(); };

export function client() {
  let cookie = '';
  return async (method, path, body, { raw, headers = {} } = {}) => {
    const res = await fetch(base + path, { method, redirect: 'manual', body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
      headers: { 'x-requested-with': 'dragoman', ...(raw ? {} : { 'content-type': 'application/json' }), cookie, ...headers } });
    const set = res.headers.getSetCookie?.()[0]; if (set) cookie = set.split(';')[0];
    const t = await res.text(); let json; try { json = JSON.parse(t); } catch { /* html */ }
    return { status: res.status, json, text: t, headers: res.headers };
  };
}
let n = 0;
export async function member(plan = 'free', role = 'user') {
  const mail = `user${++n}@example.com`, pass = 'a long passphrase';
  run('INSERT INTO users (name, email, pass, role, plan, created_at) VALUES (?,?,?,?,?,?)', `User ${n}`, mail, await hashPassword(pass), role, plan, Date.now());
  const c = client(); await c('POST', '/api/auth/login', { email: mail, password: pass });
  return Object.assign(c, { mail, pass, id: get('SELECT id FROM users WHERE email = ?', mail).id });
}
