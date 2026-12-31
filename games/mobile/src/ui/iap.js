import Constants from 'expo-constants';
import * as IAP from 'expo-iap';
import { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { PRODUCTS } from '../logic/economy';
import { settle } from '../logic/purchases';
import { MARKET, useGame, VERIFY_URL } from './state';

/** Only Google and Apple billing exist; other markets hide the shop. */
export const shopEnabled = MARKET === 'play';
const Ctx = createContext({ available: false, prices: {}, message: null, buy() {}, restore() {} });
export const useShop = () => useContext(Ctx);

export function ShopProvider({ children }) {
  const { data, save } = useGame();
  const [available, setAvailable] = useState(false);
  const [prices, setPrices] = useState({});
  const [message, setMessage] = useState(null);

  async function handle(purchase) {
    try {
      const result = await settle(purchase, {
        platform: Platform.OS,
        packageName: Platform.OS === 'ios' ? Constants.expoConfig.ios.bundleIdentifier : Constants.expoConfig.android.package,
        url: VERIFY_URL,
        data,
        save,
        finish: IAP.finishTransaction,
      });
      setMessage(result === 'unverified' ? 'unverified' : null);
    } catch {
      setMessage('error'); // redelivered on next start
    }
  }
  const restore = async () => {
    try {
      if (Platform.OS === 'ios') await IAP.restorePurchases();
      for (const p of await IAP.getAvailablePurchases()) await handle(p);
    } catch {
      setMessage('error');
    }
  };

  useEffect(() => {
    if (!shopEnabled) return undefined;
    let alive = true;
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
        // Retry anything paid for but never verified. Neither call asks for a password.
        const pending = Platform.OS === 'ios' ? await IAP.getPendingTransactionsIOS() : await IAP.getAvailablePurchases();
        for (const p of pending) await handle(p);
      } catch {
        if (alive) setAvailable(false);
      }
    })();
    return () => {
      alive = false;
      subs.forEach((x) => x?.remove());
      IAP.endConnection()?.catch?.(() => {});
    };
  }, []);

  async function buy(id) {
    try {
      await IAP.requestPurchase({ request: { apple: { sku: id }, google: { skus: [id] } }, type: 'in-app' });
    } catch (e) {
      if (e?.code !== 'user-cancelled') setMessage('error');
    }
  }
  return <Ctx.Provider value={{ available, prices, message, buy, restore }}>{children}</Ctx.Provider>;
}
