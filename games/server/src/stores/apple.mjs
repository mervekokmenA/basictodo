import { jwt } from './jwt.mjs';

/** Asks Apple's App Store Server API; production first, then sandbox (TestFlight and review). */
export function appleStore(config, fetchFn = fetch) {
  return async ({ packageName, productId, token }) => {
    if (!config) throw new Error('apple not configured');
    const now = Math.floor(Date.now() / 1000);
    const auth = jwt(
      { alg: 'ES256', kid: config.keyId, typ: 'JWT' },
      { iss: config.issuerId, iat: now, exp: now + 600, aud: 'appstoreconnect-v1', bid: packageName },
      'SHA256',
      { key: config.key, dsaEncoding: 'ieee-p1363' },
    );
    for (const host of ['api.storekit.itunes.apple.com', 'api.storekit-sandbox.itunes.apple.com']) {
      const res = await fetchFn(`https://${host}/inApps/v1/transactions/${token}`, {
        headers: { authorization: `Bearer ${auth}` },
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 404) continue;
      if (!res.ok) throw new Error(`apple ${res.status}`);
      // Trusted because it came straight from Apple over TLS.
      const { signedTransactionInfo } = await res.json();
      const tx = JSON.parse(Buffer.from(signedTransactionInfo.split('.')[1], 'base64url'));
      return tx.bundleId === packageName && tx.productId === productId && !tx.revocationDate;
    }
    return false;
  };
}
