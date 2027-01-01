import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { client, member, close, run } from './helpers.js';
after(close);

test('admin area is closed to everyone else', async () => {
  for (const [c, s] of [[client(), 401], [await member(), 403], [await member('premium'), 403]])
    for (const p of ['stats', 'users', 'payments', 'inbox', 'settings', 'errors', 'plans', 'pages', 'faqs']) assert.equal((await c('GET', `/api/admin/${p}`)).status, s);
});
test('manage users', async () => {
  const a = await member('free', 'admin'), u = await member();
  assert.equal((await a('PATCH', `/api/admin/users/${u.id}`, { plan: 'premium' })).status, 200); assert.equal((await u('GET', '/api/quota')).json.plan, 'premium');
  await a('PATCH', `/api/admin/users/${u.id}`, { blocked: true }); assert.equal((await u('GET', '/api/session')).json.user, null);
  assert.equal((await u('POST', '/api/auth/login', { email: u.mail, password: u.pass })).status, 403);
  assert.ok(!('pass' in (await a('GET', `/api/admin/users/${u.id}`)).json));
  assert.equal((await a('DELETE', `/api/admin/users/${a.id}`)).status, 403);
  assert.equal((await a('DELETE', `/api/admin/users/${u.id}`)).status, 200); assert.equal((await a('GET', `/api/admin/users/${u.id}`)).status, 404);
});
test('plans, payments, settings, content, inbox', async () => {
  const a = await member('free', 'admin'), u = await member(), p = (await a('GET', '/api/admin/plans')).json.plans.find((x) => x.id === 'free');
  assert.equal((await a('PUT', '/api/admin/plans/free', { ...p, daily_limit: 7 })).status, 200); assert.equal((await u('GET', '/api/quota')).json.limit, 7);
  assert.equal((await a('PUT', '/api/admin/plans/free', { ...p, daily_limit: -1 })).status, 400);
  await u('POST', '/api/account/billing/checkout', { number: '4242424242424242', exp: '12/40', cvc: '123' });
  const pay = (await a('GET', '/api/admin/payments')).json.payments[0];
  assert.equal((await a('POST', `/api/admin/payments/${pay.id}/refund`)).status, 200); assert.equal((await u('GET', '/api/quota')).json.plan, 'free');
  assert.equal((await a('POST', `/api/admin/payments/${pay.id}/refund`)).status, 400);
  assert.equal((await a('PUT', '/api/admin/settings', { model: 'x; drop' })).status, 400); assert.equal((await a('PUT', '/api/admin/settings', { notice: 'Hi' })).status, 200);
  assert.equal((await u('GET', '/api/session')).json.site.notice, 'Hi');
  const { id } = (await a('POST', '/api/admin/faqs', { q: 'Q?', a: 'A', sort: 1, published: false })).json;
  assert.ok(!(await u('GET', '/api/faqs')).json.faqs.some((f) => f.id === id)); assert.equal((await a('DELETE', `/api/admin/faqs/${id}`)).status, 200);
  assert.equal((await a('PUT', '/api/admin/pages/about', { title: 'T', body: 'B' })).status, 200); assert.equal((await u('GET', '/api/pages/about')).json.title, 'T');
  run("UPDATE users SET plan = 'premium' WHERE id = ?", u.id);
  await client()('POST', '/api/contact', { name: 'N', email: 'n@example.com', subject: 'S', body: 'a long message' });
  await u('POST', '/api/contact', { name: 'N', email: 'n@example.com', subject: 'Urgent', body: 'a long message' }); await u('POST', '/api/feedback', { rating: 5, body: '' });
  const box = (await a('GET', '/api/admin/inbox')).json; assert.equal(box.messages[0].subject, 'Urgent'); assert.equal(box.feedback.length, 1);
  assert.equal((await a('GET', '/api/admin/stats')).json.users >= 1, true);
});
test('pages have titles, unknown ones are 404, headers are set', async () => {
  const c = client(), r = await c('GET', '/pricing'); assert.match(r.text, /<title>Pricing \| Dragoman/); assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal((await c('GET', '/nope')).status, 404); assert.equal((await c('GET', '/api/nope')).status, 404); assert.equal((await c('GET', '/.env')).text.includes('GEMINI_API_KEY='), false);
});
