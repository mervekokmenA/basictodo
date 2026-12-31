import assert from 'node:assert/strict';
import { generateKeyPairSync, verify as checkSig } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import { loadConfig } from '../src/config.mjs';
import { createHandler, rateLimiter } from '../src/http.mjs';
import { memoryLedger } from '../src/ledger.mjs';
import { createService, signedText } from '../src/service.mjs';
import { appleStore } from '../src/stores/apple.mjs';
import { googleStore } from '../src/stores/google.mjs';

const id = (c) => c.repeat(32);
const good = { platform: 'android', packageName: 'com.mervekokmen.lezzet_games.cay', productId: 'coins_small', token: 'x'.repeat(40), installId: id('a'), nonce: id('b') };
const keys = generateKeyPairSync('ed25519');
const service = (answer = true) => createService({
  stores: { android: async () => { if (answer instanceof Error) throw answer; return answer; }, ios: async () => answer },
  ledger: memoryLedger(), signingKey: keys.privateKey, log: () => {},
});

test('signs the answer', async () => {
  const { body } = await service()(good);
  assert.equal(body.valid, true);
  assert.equal(checkSig(null, Buffer.from(signedText(good, true)), keys.publicKey, Buffer.from(body.sig, 'hex')), true);
});

test('a consumable cannot be shared around', async () => {
  const verify = service();
  for (const [install, expected] of [['a', true], ['a', true], ['c', true], ['d', false], ['a', true]])
    assert.equal((await verify({ ...good, installId: id(install) })).body.valid, expected);
  const theme = { ...good, productId: 'theme_gold' };
  for (const install of ['a', 'c', 'd']) assert.equal((await verify({ ...theme, installId: id(install) })).body.valid, true);
});

test('rejects bad input and fails closed', async () => {
  for (const bad of [null, { ...good, productId: 'constructor' }, { ...good, packageName: 'x' }, { ...good, nonce: 'z' }, { ...good, platform: 'web' }, { ...good, platform: 'ios' }])
    assert.equal((await service()(bad)).status, 400);
  assert.equal((await service(new Error('down'))(good)).status, 502);
});

const reply = (status, body) => ({ status, ok: status === 200, json: async () => body });

test('google: only a completed purchase', async () => {
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const ask = (status, body) => googleStore({ client_email: 'a@b', private_key: privateKey }, async (url) => (url.includes('oauth2') ? reply(200, { access_token: 't' }) : reply(status, body)))(good);
  assert.equal(await ask(200, { purchaseState: 0 }), true);
  assert.equal(await ask(200, { purchaseState: 1 }), false);
  assert.equal(await ask(404, {}), false);
  await assert.rejects(ask(500, {}));
  await assert.rejects(googleStore(null)(good));
});

test('apple: match, sandbox fallback, refund, mismatch', async () => {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256', privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
  const req = { packageName: 'com.mervekokmen.lezzetgames.cay', productId: 'coins_small', token: '123' };
  const tx = { bundleId: req.packageName, productId: req.productId };
  const ask = (info, statuses = [200]) => appleStore({ key: privateKey, keyId: 'k', issuerId: 'i' }, async () => reply(statuses.shift() ?? 404, { signedTransactionInfo: `h.${Buffer.from(JSON.stringify(info)).toString('base64url')}.s` }))(req);
  assert.equal(await ask(tx), true);
  assert.equal(await ask(tx, [404, 200]), true);
  assert.equal(await ask(tx, [404, 404]), false);
  assert.equal(await ask({ ...tx, revocationDate: 1 }), false);
  assert.equal(await ask({ ...tx, productId: 'coins_large' }), false);
  await assert.rejects(ask(tx, [500]));
});

test('http: routes, limits, headers, pages', async (t) => {
  const server = createServer(createHandler({ verify: service(), config: { supportEmail: 'help@example.com', publisher: '<x>' }, limited: rateLimiter(2) })).listen(0);
  t.after(() => server.close());
  const url = `http://127.0.0.1:${server.address().port}`;
  const privacy = await fetch(`${url}/privacy`);
  assert.equal(privacy.status, 200);
  assert.equal(privacy.headers.get('x-frame-options'), 'DENY');
  const html = await privacy.text();
  assert.match(html, /help@example\.com/);
  assert.doesNotMatch(html, /<x>/);
  assert.equal((await fetch(`${url}/nope`)).status, 404);
  assert.equal((await fetch(`${url}/verify`, { method: 'PUT' })).status, 405);
  const post = (body) => fetch(`${url}/verify`, { method: 'POST', body });
  assert.equal((await post('{')).status, 400);
  assert.equal((await post(JSON.stringify(good))).status, 200);
  assert.equal((await post(JSON.stringify(good))).status, 429);
});

test('production refuses to start half-configured', () => {
  assert.throws(() => loadConfig({ NODE_ENV: 'production' }), /VERIFY_SIGNING_KEY, DATABASE_URL/);
});
