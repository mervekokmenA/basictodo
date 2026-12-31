import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { handler, verify } from './verify.mjs';

const good = { packageName: 'com.mervekokmen.lezzet_games.cay', productId: 'coins_small', token: 'x'.repeat(40) };
const play = (status, body) => ({
  getToken: async () => 't',
  fetchFn: async () => ({ ok: status === 200, status, json: async () => body }),
});

test('accepts only a completed purchase', async () => {
  assert.equal((await verify(good, play(200, { purchaseState: 0 }))).body.valid, true);
  assert.equal((await verify(good, play(200, { purchaseState: 1 }))).body.valid, false);
  assert.equal((await verify(good, play(404, {}))).body.valid, false);
});

test('fails closed', async () => {
  assert.equal((await verify(good, play(500, {}))).status, 502);
  assert.equal((await verify({ ...good, productId: 'free' }, play(200, { purchaseState: 0 }))).status, 400);
  assert.equal((await verify(null)).status, 400);
});

test('http: rejects bad method and bad json', async (t) => {
  const server = createServer(handler).listen(0);
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(url)).status, 405);
  assert.equal((await fetch(url, { method: 'POST', body: '{' })).status, 400);
});
