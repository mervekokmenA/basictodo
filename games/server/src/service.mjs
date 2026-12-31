import { createHash, sign } from 'node:crypto';
import { BUNDLES, PACKAGES, PRODUCTS } from './catalog.mjs';

const HEX = /^[0-9a-f]{32}$/;

export function parseRequest(input) {
  const { platform, packageName, productId, token, installId, nonce } = input ?? {};
  const apps = platform === 'ios' ? BUNDLES : platform === 'android' ? PACKAGES : null;
  const tokenShape = platform === 'ios' ? /^[0-9]{1,30}$/ : /^[\x21-\x7e]{10,4000}$/;
  const ok = apps?.includes(packageName) && Object.hasOwn(PRODUCTS, productId) &&
    typeof token === 'string' && tokenShape.test(token) && HEX.test(installId ?? '') && HEX.test(nonce ?? '');
  return ok ? { platform, packageName, productId, token, installId, nonce } : null;
}

/** The exact text that is signed; the app rebuilds it to check the signature. */
export const signedText = ({ nonce, packageName, productId, token }, valid) =>
  `${nonce}.${packageName}.${productId}.${token}.${valid}`;

/** stores: { ios, android } functions; ledger: claim(); signingKey: Ed25519 or null (dev). */
export function createService({ stores, ledger, signingKey, log = console.error }) {
  return async function verify(input) {
    const request = parseRequest(input);
    if (!request) return { status: 400, body: { valid: false } };
    try {
      let valid = await stores[request.platform](request);
      if (valid && PRODUCTS[request.productId].consumable) {
        valid = await ledger.claim({
          tokenHash: createHash('sha256').update(request.token).digest('hex'),
          installId: request.installId,
          platform: request.platform,
          appId: request.packageName,
          productId: request.productId,
        });
      }
      const sig = signingKey ? sign(null, Buffer.from(signedText(request, valid)), signingKey).toString('hex') : '';
      return { status: 200, body: { valid, sig } };
    } catch (error) {
      log('verify failed:', error.message); // never log tokens
      return { status: 502, body: { valid: false } };
    }
  };
}
