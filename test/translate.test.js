import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { client, member, seen, fake, close, get, run, all } from './helpers.js';
after(close);
const T = { text: 'hello', to: 'es' };

test('guest translates, key stays on the server, nothing is stored upstream', async () => {
  const c = client(), r = await c('POST', '/api/translate', T);
  assert.equal(r.status, 200); assert.equal(r.json.text, 'hola'); assert.equal(r.json.detected, 'en'); assert.equal(r.json.id, null);
  const s = seen.at(-1);
  assert.equal(s.key, 'SECRET-KEY'); assert.equal(s.url, '/interactions'); assert.equal(s.body.store, false); assert.equal(s.body.input, 'hello');
  assert.ok(!r.text.includes('SECRET-KEY')); assert.equal(get('SELECT COUNT(*) n FROM translations').n, 0);
  assert.equal(get('SELECT tokens FROM usage').tokens, 42);
});
test('guest limit holds under parallel requests', async () => {
  const c = client(), r = await Promise.all(Array.from({ length: 9 }, () => c('POST', '/api/translate', T)));
  assert.equal(r.filter((x) => x.status === 200).length, 4); // one was used above
  assert.equal(r.find((x) => x.status === 429).json.error.code, 'limit');
});
test('failed calls do not use up the allowance and never leak the key', async () => {
  const c = await member(); fake.status = 429;
  const r = await c('POST', '/api/translate', T); fake.status = 200;
  assert.equal(r.status, 503); assert.ok(!r.text.includes('SECRET'));
  assert.equal((await c('GET', '/api/quota')).json.used, 0);
  const e = all('SELECT message FROM errors'); assert.ok(e.length && e.every((x) => !x.message.includes('SECRET-KEY')));
});
test('input is validated', async () => {
  const c = await member();
  for (const b of [{}, { text: ' ', to: 'es' }, { text: 'x', to: 'xx' }, { text: 'x', to: 'es', tone: 'rude' }, { text: 5, to: 'es' }, { text: 'x', to: 'es', from: 'zz' }]) assert.equal((await c('POST', '/api/translate', b)).status, 400);
  assert.equal((await c('POST', '/api/translate', { text: 'x'.repeat(2001), to: 'es' })).status, 413);
  assert.equal((await c('POST', '/api/assist', { text: 'x', mode: 'hack' })).status, 400);
});
test('history belongs to its owner; favourites need premium', async () => {
  const a = await member(), b = await member('premium');
  const id = (await a('POST', '/api/translate', T)).json.id; assert.ok(id);
  assert.equal((await a('PUT', `/api/account/history/${id}/fav`, { fav: true })).status, 403);
  assert.equal((await b('PUT', `/api/account/history/${id}/fav`, { fav: true })).status, 404);
  assert.equal((await b('DELETE', `/api/account/history/${id}`)).status, 404);
  const mine = (await b('POST', '/api/translate', T)).json.id;
  assert.equal((await b('PUT', `/api/account/history/${mine}/fav`, { fav: true })).status, 200);
  assert.equal((await b('GET', '/api/account/history?saved=1')).json.items.length, 1);
  assert.equal((await b('GET', '/api/account/history?q=%25')).json.items.length, 0);
});
test('history can be switched off', async () => {
  const c = await member(); await c('PUT', '/api/account/settings', { target: 'fr', tone: 'formal', tz: 'Asia/Manila', keepHistory: false });
  assert.equal((await c('POST', '/api/translate', T)).json.id, null);
});
test('files: premium only, checked by content', async () => {
  const free = await member(), pro = await member('premium');
  const send = (c, raw, name) => c('POST', `/api/translate-file?to=es&name=${name}`, undefined, { raw, headers: { 'content-type': 'application/octet-stream' } });
  assert.equal((await send(free, Buffer.from('hello'), 'a.txt')).status, 403);
  assert.equal((await send(pro, Buffer.from('hello'), 'a.txt')).json.text, 'hola');
  assert.equal((await send(pro, Buffer.from('MZ\0\0'), 'a.pdf')).status, 415);
  const pdf = await send(pro, Buffer.from('%PDF-1.4 x'), 'a.pdf'); assert.equal(pdf.status, 200);
  assert.deepEqual(seen.at(-1).body.input[0].type, 'document');
  assert.equal((await send(pro, Buffer.alloc(9 * 1024 * 1024, 65), 'a.txt')).status, 413);
});
test('site-wide cap and maintenance stop calls', async () => {
  const c = await member();
  run("UPDATE settings SET value='0' WHERE key='daily_cap'"); assert.equal((await c('POST', '/api/translate', T)).json.error.code, 'cap');
  run("UPDATE settings SET value='400' WHERE key='daily_cap'"); run("UPDATE settings SET value='1' WHERE key='maintenance'");
  assert.equal((await c('POST', '/api/translate', T)).json.error.code, 'maintenance'); run("UPDATE settings SET value='0' WHERE key='maintenance'");
});
