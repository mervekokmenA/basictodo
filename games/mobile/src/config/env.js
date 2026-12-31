import Constants from 'expo-constants';

const extra = Constants.expoConfig?.extra ?? {};

export const GAME = extra.game || 'cay';
export const MARKET = extra.market || 'play';
export const APP_ID = {
  ios: Constants.expoConfig?.ios?.bundleIdentifier,
  android: Constants.expoConfig?.android?.package,
};
/** Purchases work only with an https server and its public key. */
const base = /^https:\/\/[^\s]+$/.test(extra.apiUrl || '') ? extra.apiUrl.replace(/\/+$/, '') : '';
const publicKey = /^[0-9a-f]{64}$/.test(extra.verifyPublicKey || '') ? extra.verifyPublicKey : '';
export const VERIFY = { url: base && `${base}/verify`, publicKey };
export const LINKS = base ? { privacy: `${base}/privacy`, terms: `${base}/terms`, support: `${base}/support` } : null;
/** Only Google and Apple billing exist; other markets hide the shop. */
export const shopEnabled = MARKET === 'play';
