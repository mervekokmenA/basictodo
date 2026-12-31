// Verifies Google Play purchases. No dependencies; Node 22+.
// Env: GOOGLE_SERVICE_ACCOUNT = service account JSON (never commit it).
import { createServer } from 'node:http';
import { createSign } from 'node:crypto';

export const PRODUCTS = ['coins_small', 'coins_medium', 'coins_large', 'starter_pack', 'theme_gold'];
export const PACKAGES = ['cay', 'coffee', 'basket'].map((g) => `com.mervekokmen.lezzet_games.${g}`);

const b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');

async function accessToken(account, fetchFn) {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 600,
  })}`;
  const sig = createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url');
  const res = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${sig}`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`auth ${res.status}`);
  return (await res.json()).access_token;
}

export async function verify(input, { fetchFn = fetch, getToken } = {}) {
  const { packageName, productId, token } = input ?? {};
  if (!PACKAGES.includes(packageName) || !PRODUCTS.includes(productId) ||
      typeof token !== 'string' || token.length < 10 || token.length > 4000) {
    return { status: 400, body: { valid: false } };
  }
  try {
    const auth = getToken
      ? await getToken()
      : await accessToken(JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT), fetchFn);
    const url = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' +
      `${packageName}/purchases/products/${productId}/tokens/${encodeURIComponent(token)}`;
    const res = await fetchFn(url, {
      headers: { authorization: `Bearer ${auth}` },
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404 || res.status === 400) return { status: 200, body: { valid: false } };
    if (!res.ok) throw new Error(`play ${res.status}`);
    const purchase = await res.json();
    return { status: 200, body: { valid: purchase.purchaseState === 0 } };
  } catch (error) {
    console.error('verify failed:', error.message);
    return { status: 502, body: { valid: false } };
  }
}

const hits = new Map();
function limited(ip, now = Date.now()) {
  if (hits.size > 10000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 30;
}

export function handler(req, res) {
  const send = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST') return send(405, { valid: false });
  if (limited(req.socket.remoteAddress)) return send(429, { valid: false });
  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
    if (raw.length > 8192) req.destroy();
  });
  req.on('end', async () => {
    let input;
    try {
      input = JSON.parse(raw);
    } catch {
      return send(400, { valid: false });
    }
    const result = await verify(input);
    send(result.status, result.body);
  });
}

if (import.meta.main) createServer(handler).listen(process.env.PORT ?? 8080);
