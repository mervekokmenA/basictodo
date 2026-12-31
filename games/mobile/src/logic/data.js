import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';

export const blank = () => ({
  v: 1, coins: 0, level: 1, stars: {}, upgrades: {}, owned: [], granted: [], achievements: [],
  served: 0, endless: 0, streak: 0, daily: 0, lang: '', sound: true, haptics: true,
  relaxed: false, tutorial: false, board: [], orders: [], energy: 100, energyStamp: 0,
  renovation: 0, delivered: 0,
});

/** Accepts only known fields with the right type and range. */
export function sanitize(raw) {
  const d = blank();
  if (!raw || typeof raw !== 'object') return d;
  const int = (k, min = 0, max = 2 ** 40) => {
    if (Number.isInteger(raw[k])) d[k] = Math.max(min, Math.min(max, raw[k]));
  };
  int('coins'); int('level', 1, 999); int('served'); int('endless'); int('streak'); int('daily');
  int('energy', 0, 999); int('energyStamp'); int('renovation', 0, 99); int('delivered');
  for (const k of ['sound', 'haptics', 'relaxed', 'tutorial']) if (typeof raw[k] === 'boolean') d[k] = raw[k];
  if (raw.lang === 'tr' || raw.lang === 'en') d.lang = raw.lang;
  for (const k of ['owned', 'granted', 'achievements', 'orders'])
    if (Array.isArray(raw[k])) d[k] = raw[k].filter((x) => typeof x === 'string');
  if (Array.isArray(raw.board)) d.board = raw.board.map((x) => (typeof x === 'string' ? x : null));
  for (const k of ['stars', 'upgrades'])
    if (raw[k] && typeof raw[k] === 'object')
      for (const [key, v] of Object.entries(raw[k]))
        if (Number.isInteger(v)) d[k][key] = Math.max(0, Math.min(3, v));
  return d;
}

const mac = (key, body) => bytesToHex(hmac(sha256, utf8ToBytes(key), utf8ToBytes(body)));

/** HMAC + backup copy. Deters casual editing only; purchases are checked on the server. */
export class SaveRepository {
  constructor(storage, key, slot = 'game') {
    Object.assign(this, { storage, key, slot, recovered: false });
  }
  encode(d) {
    const body = JSON.stringify(d);
    return JSON.stringify({ body, mac: mac(this.key, body) });
  }
  decode(raw) {
    try {
      const env = JSON.parse(raw);
      return env.mac === mac(this.key, env.body) ? sanitize(JSON.parse(env.body)) : null;
    } catch {
      return null;
    }
  }
  async load() {
    const raw = await this.storage.getItem(this.slot);
    const main = raw && this.decode(raw);
    if (main) return main;
    this.recovered = !!raw;
    const bak = await this.storage.getItem(`${this.slot}.bak`);
    return (bak && this.decode(bak)) || blank();
  }
  async store(d) {
    const next = this.encode(d);
    const old = await this.storage.getItem(this.slot);
    if (old && this.decode(old)) await this.storage.setItem(`${this.slot}.bak`, old);
    await this.storage.setItem(this.slot, next);
  }
}
