/** @jest-environment node */
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { join } from 'node:path';
import { blank } from '../src/domain/save';
import { settle } from '../src/services/purchases';

let child, info;
beforeAll(async () => {
  child = spawn(process.execPath, [join(__dirname, 'helpers/test-server.mjs')]);
  info = JSON.parse(await new Promise((ok, fail) => {
    child.stdout.once('data', (d) => ok(String(d)));
    child.once('error', fail);
  }));
});
afterAll(() => child.kill());

const post = (_url, { method, headers, body }) =>
  new Promise((ok, fail) => {
    const req = request({ port: info.port, path: '/verify', method, headers }, (res) => {
      let text = '';
      res.on('data', (d) => (text += d));
      res.on('end', () => ok({ ok: res.statusCode === 200, status: res.statusCode, json: async () => JSON.parse(text) }));
    });
    req.on('error', fail);
    req.end(body);
  });

test('the app accepts what the real server signs', async () => {
  const data = blank();
  const finish = jest.fn();
  const buy = (purchaseToken) =>
    settle(
      { productId: 'coins_small', purchaseToken },
      {
        platform: 'android', packageName: 'com.mervekokmen.lezzet_games.cay', installId: 'a'.repeat(32), nonce: 'b'.repeat(32),
        verify: { url: 'https://server/verify', publicKey: info.key, fetchFn: post, delay: 0 },
        data, save: async () => true, finish,
      },
    );
  expect(await buy('paid-token-123456')).toBe('ok');
  expect(await buy('fake-token-123456')).toBe('rejected');
  expect([data.coins, finish.mock.calls.length]).toEqual([500, 1]);
});
