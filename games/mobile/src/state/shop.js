import * as IAP from 'expo-iap';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { APP_ID, shopEnabled, VERIFY } from '../config/env';
import { deviceSecret, randomHex } from '../data/secrets';
import { PRODUCTS } from '../domain/economy';
import { report } from '../services/logger';
import { settle } from '../services/purchases';
import { useGame } from './game';

const Ctx = createContext({ available: false, prices: {}, message: null, busy: false, buy() {}, restore() {} });
export const useShop = () => useContext(Ctx);

export function ShopProvider({ children }) {
  const { data, save } = useGame();
  const [available, setAvailable] = useState(false);
  const [prices, setPrices] = useState({});
  const [message, setMessage] = useState(null);

  const inFlight = useRef(new Set());
  const [busy, setBusy] = useState(false);
  // The data object is replaced by "delete my data", so always read the latest.
  const latest = useRef(data);
  latest.current = data;

  async function handle(purchase) {
    const key = purchase.purchaseToken || purchase.transactionId || purchase.id;
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    try {
      const result = await settle(purchase, {
        platform: Platform.OS,
        packageName: APP_ID[Platform.OS],
        installId: await deviceSecret('install-id', 16),
        nonce: randomHex(16),
        verify: VERIFY,
        data: latest.current,
        save,
        finish: IAP.finishTransaction,
      });
      setMessage(result === 'unverified' || result === 'rejected' ? result : result === 'pending' ? 'pending' : result === 'unsaved' ? 'error' : null);
    } catch (e) {
      report('purchase', e); // redelivered on next start
      setMessage('error');
    } finally {
      inFlight.current.delete(key);
    }
  }

  /** Anything paid for but not yet delivered. Neither call asks for a password. */
  async function retryPending() {
    const list = Platform.OS === 'ios' ? await IAP.getPendingTransactionsIOS() : await IAP.getAvailablePurchases();
    for (const p of list) await handle(p);
  }

  const restore = async () => {
    setBusy(true);
    try {
      if (Platform.OS === 'ios') await IAP.restorePurchases();
      for (const p of await IAP.getAvailablePurchases()) await handle(p);
    } catch (e) {
      report('restore', e);
      setMessage('error');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    // Never take money that could not be verified.
    if (!shopEnabled || !VERIFY.url || !VERIFY.publicKey) return undefined;
    let alive = true;
    let ready = false;
    const subs = [];
    (async () => {
      try {
        subs.push(IAP.purchaseUpdatedListener(handle));
        subs.push(IAP.purchaseErrorListener((e) => e.code !== 'user-cancelled' && setMessage('error')));
        await IAP.initConnection();
        const list = await IAP.fetchProducts({ skus: PRODUCTS.map((p) => p.id), type: 'in-app' });
        if (!alive) return;
        setPrices(Object.fromEntries((list || []).map((p) => [p.id, p.displayPrice])));
        setAvailable(true);
        ready = true;
        await retryPending();
      } catch (e) {
        report('store', e);
        if (alive) setAvailable(false);
      }
    })();
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active' && ready) retryPending().catch((e) => report('retry', e));
    });
    return () => {
      alive = false;
      app.remove();
      subs.forEach((x) => x?.remove());
      IAP.endConnection()?.catch?.(() => {});
    };
  }, []);

  async function buy(id) {
    setBusy(true);
    setMessage(null);
    try {
      await IAP.requestPurchase({ request: { apple: { sku: id }, google: { skus: [id] } }, type: 'in-app' });
    } catch (e) {
      if (e?.code !== 'user-cancelled') {
        report('buy', e);
        setMessage('error');
      }
    } finally {
      setBusy(false);
    }
  }
  return <Ctx.Provider value={{ available, prices, message, busy, buy, restore }}>{children}</Ctx.Provider>;
}
