import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { client, member, close, get, base } from './helpers.js';
after(close);
const card = { number: '4242 4242 4242 4242', exp: '12/40', cvc: '123' };

test('sign up, log out, log in; password is hashed and cookie is locked down', async () => {
  const c = client(), b = { name: 'Ana', email: 'Ana@Example.com', password: 'correct horse battery' };
  const r = await c('POST', '/api/auth/signup', b); assert.equal(r.status, 201); assert.equal(r.json.user.email, 'ana@example.com');
  assert.match(r.headers.getSetCookie()[0], /HttpOnly; SameSite=Lax/); assert.ok(!('pass' in r.json.user));
  assert.ok(!get('SELECT pass FROM users').pass.includes('horse'));
  assert.equal((await c('POST', '/api/auth/signup', b)).status, 409);
  await c('POST', '/api/auth/logout'); assert.equal((await c('GET', '/api/session')).json.user, null);
  assert.equal((await c('POST', '/api/auth/login', { ...b, password: 'wrong' })).status, 401);
  assert.equal((await c('POST', '/api/auth/login', b)).status, 200);
});
test('requests from another site are refused', async () => {
  const c = await member();
  assert.equal((await c('DELETE', '/api/account/history', undefined, { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await fetch(`${base}/api/auth/logout`, { method: 'POST' })).status, 403);
});
test('password reset works once and ends other sessions', async (t) => {
  const c = await member(); let line = ''; t.mock.method(console, 'log', (s) => { line += s; });
  assert.deepEqual((await c('POST', '/api/auth/forgot', { email: 'nobody@example.com' })).json, { ok: true }); assert.equal(line, '');
  await c('POST', '/api/auth/forgot', { email: c.mail }); const token = line.split('#')[1];
  assert.equal((await c('POST', '/api/auth/reset', { token, password: 'a brand new phrase' })).status, 200);
  assert.equal((await c('GET', '/api/session')).json.user, null);
  assert.equal((await c('POST', '/api/auth/reset', { token, password: 'a brand new phrase' })).status, 400);
  assert.equal((await c('POST', '/api/auth/login', { email: c.mail, password: 'a brand new phrase' })).status, 200);
});
test('checkout accepts test cards only and stores no card number', async () => {
  const c = await member(), pay = (b) => c('POST', '/api/account/billing/checkout', { ...card, ...b });
  assert.equal((await pay({ number: '4111111111111111' })).status, 400); assert.equal((await pay({ exp: '01/20' })).status, 400);
  assert.equal((await pay({ number: '4000000000000002' })).status, 402); assert.equal((await c('GET', '/api/quota')).json.plan, 'free');
  assert.equal((await pay({})).status, 200); assert.equal((await c('GET', '/api/quota')).json.plan, 'premium');
  assert.equal((await pay({})).status, 409);
  const p = (await c('GET', '/api/account/billing')); assert.equal(p.json.payments.length, 2); assert.ok(!p.text.includes('424242'));
});
test('premium ends on its date', async () => {
  const c = await member('premium'); const { run } = await import('./helpers.js'); run('UPDATE users SET plan_until = 5 WHERE id = ?', c.id);
  assert.equal((await c('GET', '/api/quota')).json.plan, 'free');
});
test('profile, password, export, deletion', async () => {
  const c = await member();
  assert.equal((await c('PUT', '/api/account/profile', { name: 'B', email: 'new@example.com' })).status, 403);
  assert.equal((await c('PUT', '/api/account/profile', { name: 'B', email: 'new@example.com', current: c.pass })).json.user.email, 'new@example.com');
  assert.equal((await c('PUT', '/api/account/password', { current: 'no', password: 'another long one' })).status, 403);
  assert.equal((await c('GET', '/api/account/export')).json.profile.name, 'B');
  await c('POST', '/api/account/billing/checkout', card);
  assert.equal((await c('DELETE', '/api/account', { current: 'no' })).status, 403);
  assert.equal((await c('DELETE', '/api/account', { current: c.pass })).status, 200); assert.equal(get("SELECT COUNT(*) n FROM payments WHERE email = 'new@example.com'").n, 0); assert.equal((await c('GET', '/api/session')).json.user, null);
});
