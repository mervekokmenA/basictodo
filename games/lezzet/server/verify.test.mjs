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

const apple = { platform: 'ios', packageName: 'com.mervekokmen.lezzetgames.cay', productId: 'coins_small', token: '2000000123' };
const signed = (tx) => `h.${Buffer.from(JSON.stringify(tx)).toString('base64url')}.s`;
const store = (tx, statuses = [200]) => ({
  getToken: async () => 't',
  fetchFn: async () => {
    const status = statuses.shift() ?? 404;
    return { status, ok: status === 200, json: async () => ({ signedTransactionInfo: signed(tx) }) };
  },
});
const tx = { bundleId: apple.packageName, productId: apple.productId };

test('apple: matching transaction, sandbox fallback, refunds, mismatches', async () => {
  assert.equal((await verify(apple, store(tx))).body.valid, true);
  assert.equal((await verify(apple, store(tx, [404, 200]))).body.valid, true);
  assert.equal((await verify(apple, store(tx, [404, 404]))).body.valid, false);
  assert.equal((await verify(apple, store({ ...tx, revocationDate: 1 }))).body.valid, false);
  assert.equal((await verify(apple, store({ ...tx, productId: 'coins_large' }))).body.valid, false);
  assert.equal((await verify(apple, store(tx, [500]))).status, 502);
  assert.equal((await verify({ ...apple, token: '../x' }, store(tx))).status, 400);
});
