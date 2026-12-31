export const COLS = 6, ROWS = 6, MAX_TIER = 5, MAX_ENERGY = 100, ENERGY_SECONDS = 20;
export const CHAINS = ['bread', 'veg', 'sweet'];
export const RENOVATION = [80, 140, 220, 320, 440, 580, 740, 900];

export const item = (chain, tier) => `${chain}:${tier}`;
export const chainOf = (s) => s.split(':')[0];
export const tierOf = (s) => Number(s.split(':')[1]);
export const validItem = (s) => typeof s === 'string' && /^(bread|veg|sweet):[1-5]$/.test(s);
export const reward = (o) => 6 * 2 ** (tierOf(o) - 1);
const nowSec = () => Math.floor(Date.now() / 1000);

/** Mutates the save data it is given. */
export class MergeGame {
  constructor(data, { random = Math.random, now = nowSec() } = {}) {
    this.d = data;
    this.random = random;
    if (data.board.length !== COLS * ROWS) data.board = Array(COLS * ROWS).fill(null);
    data.board = data.board.map((x) => (validItem(x) ? x : null));
    data.orders = data.orders.filter(validItem).slice(0, 3);
    this.fillOrders();
    this.regen(now);
  }
  regen(now = nowSec()) {
    const d = this.d;
    if (d.energy >= MAX_ENERGY || !d.energyStamp || d.energyStamp > now) {
      d.energyStamp = now;
      return;
    }
    const gained = Math.floor((now - d.energyStamp) / ENERGY_SECONDS);
    if (gained > 0) {
      d.energy = Math.min(MAX_ENERGY, d.energy + gained);
      d.energyStamp += gained * ENERGY_SECONDS;
    }
  }
  int(n) {
    return Math.floor(this.random() * n);
  }
  spawn(chain) {
    const d = this.d;
    const free = d.board.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
    if (d.energy <= 0 || !free.length || !CHAINS.includes(chain)) return false;
    d.energy--;
    d.board[free[this.int(free.length)]] = item(chain, this.int(8) === 0 ? 2 : 1);
    return true;
  }
  /** Merge equal items, else move or swap. Returns true on merge. */
  drop(from, to) {
    const b = this.d.board;
    if (from === to || !b[from] || to < 0 || to >= b.length) return false;
    if (b[from] === b[to] && tierOf(b[from]) < MAX_TIER) {
      b[to] = item(chainOf(b[to]), tierOf(b[to]) + 1);
      b[from] = null;
      return true;
    }
    [b[from], b[to]] = [b[to], b[from]];
    return false;
  }
  sell(i) {
    const s = this.d.board[i];
    if (!s) return 0;
    this.d.board[i] = null;
    this.d.coins += tierOf(s);
    return tierOf(s);
  }
  fillOrders() {
    const d = this.d;
    const top = Math.min(MAX_TIER, 2 + Math.floor(d.delivered / 3));
    for (let tries = 0; d.orders.length < 3; tries++) {
      const o = item(CHAINS[this.int(CHAINS.length)], 2 + this.int(top - 1));
      if (tries > 20 || !d.orders.includes(o)) d.orders.push(o);
    }
  }
  canDeliver(i) {
    return !!this.d.orders[i] && this.d.board.includes(this.d.orders[i]);
  }
  /** care: 0..1 from the basket drop. */
  complete(i, care) {
    if (!this.canDeliver(i)) return 0;
    const d = this.d;
    const o = d.orders[i];
    d.board[d.board.indexOf(o)] = null;
    d.orders.splice(i, 1);
    const coins = Math.round(reward(o) * (0.5 + Math.max(0, Math.min(1, care))));
    d.coins += coins;
    d.delivered++;
    d.energy = Math.min(MAX_ENERGY, d.energy + 8);
    this.fillOrders();
    return coins;
  }
  renovate() {
    const cost = RENOVATION[this.d.renovation];
    if (cost === undefined || this.d.coins < cost) return false;
    this.d.coins -= cost;
    this.d.renovation++;
    return true;
  }
}
