import { grant, PRODUCTS } from './economy';

/** Asks our server whether the store really sold this. Fails closed. */
export async function verifyPurchase({ url, platform, packageName, productId, token }, fetchFn = fetch) {
  if (!url?.startsWith('https://') || !token) return false;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ platform, packageName, productId, token }),
      signal: abort.signal,
    });
    return res.ok && (await res.json()).valid === true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Verify, grant, then finish. An unverified purchase stays unfinished so the
 * store hands it back on the next start.
 */
export async function settle(purchase, { platform, packageName, url, data, save, finish, fetchFn }) {
  if (purchase.purchaseState === 'pending') return 'pending';
  const product = PRODUCTS.find((p) => p.id === purchase.productId);
  if (!product) return 'unknown';
  // Apple is verified by transaction id, Google by purchase token.
  const token = platform === 'ios' ? purchase.transactionId || purchase.id : purchase.purchaseToken;
  const ok = await verifyPurchase({ url, platform, packageName, productId: product.id, token }, fetchFn);
  if (!ok) return 'unverified';
  if (grant(data, product.id, token)) await save();
  await finish({ purchase, isConsumable: product.consumable });
  return 'ok';
}
