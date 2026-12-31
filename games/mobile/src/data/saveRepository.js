import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { blank, sanitize } from '../domain/save';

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
  /** "Delete my data". Purchases already paid out stay recorded by the caller. */
  async erase(keep = {}) {
    const fresh = { ...blank(), ...keep };
    await this.storage.setItem(this.slot, this.encode(fresh));
    await this.storage.setItem(`${this.slot}.bak`, this.encode(fresh));
    return fresh;
  }
}
