import { jwt } from './jwt.mjs';

/** Asks the Google Play Developer API. Returns true or false; throws if unsure. */
export function googleStore(account, fetchFn = fetch) {
  let cached = { value: '', until: 0 };
  async function accessToken() {
    if (!account) throw new Error('google not configured');
    const now = Math.floor(Date.now() / 1000);
    if (cached.until > now + 60) return cached.value;
    const assertion = jwt(
      { alg: 'RS256', typ: 'JWT' },
      { iss: account.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 },
      'RSA-SHA256',
      account.private_key,
    );
    const res = await fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`google auth ${res.status}`);
    cached = { value: (await res.json()).access_token, until: now + 3600 };
    return cached.value;
  }
  return async ({ packageName, productId, token }) => {
    const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${packageName}/purchases/products/${productId}/tokens/${encodeURIComponent(token)}`;
    const res = await fetchFn(url, { headers: { authorization: `Bearer ${await accessToken()}` }, signal: AbortSignal.timeout(8000) });
    if (res.status === 400 || res.status === 404 || res.status === 410) return false;
    if (!res.ok) throw new Error(`google ${res.status}`);
    return (await res.json()).purchaseState === 0;
  };
}
