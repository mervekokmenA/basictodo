import { ed25519 } from '@noble/curves/ed25519.js';
import { hexToBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { grant, PRODUCTS } from '../domain/economy';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Asks our server whether the store really sold this. The answer must carry the
 * server's signature over our one-time nonce, so it cannot be faked or replayed.
 * Returns true (sold), false (signed refusal) or null (could not find out).
 */
export async function verifyPurchase(request, { url, publicKey, fetchFn = fetch, retries = 2, delay = 1500 }) {
  if (!url?.startsWith('https://') || !publicKey || !request.token) return null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 15000);
    try {
      const res = await fetchFn(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request),
        signal: abort.signal,
      });
      if (res.ok) {
        const { valid, sig } = await res.json();
        const text = `${request.nonce}.${request.packageName}.${request.productId}.${request.token}.${valid === true}`;
        const signed = typeof sig === 'string' && sig.length === 128 && ed25519.verify(hexToBytes(sig), utf8ToBytes(text), hexToBytes(publicKey));
        return signed ? valid === true : null;
      }
      if (res.status < 500 && res.status !== 429) return null;
    } catch {
      // offline or timed out: try again
    } finally {
      clearTimeout(timer);
    }
    if (attempt < retries) await wait(delay * (attempt + 1));
  }
  return null;
}

/**
 * Verify, grant, save, then finish. Anything not completed stays unfinished, so
 * the store hands it back on the next start and no paid item is lost.
 */
export async function settle(purchase, { platform, packageName, installId, nonce, verify, data, save, finish }) {
  if (purchase.purchaseState === 'pending') return 'pending';
  const product = PRODUCTS.find((p) => p.id === purchase.productId);
  if (!product) return 'unknown';
  // Apple is verified by transaction id, Google by purchase token.
  const token = platform === 'ios' ? purchase.transactionId || purchase.id : purchase.purchaseToken;
  const valid = await verifyPurchase({ platform, packageName, productId: product.id, token, installId, nonce }, verify);
  if (valid === null) return 'unverified';
  if (!valid) {
    // Refunded permanent item: take it back.
    if (!product.consumable && data.owned.includes(product.id)) {
      data.owned = data.owned.filter((id) => id !== product.id);
      await save();
    }
    return 'rejected';
  }
  grant(data, product.id, token);
  if ((await save()) === false) return 'unsaved';
  await finish({ purchase, isConsumable: product.consumable });
  return 'ok';
}
