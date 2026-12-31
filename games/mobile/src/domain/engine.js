// Pure rules of the two drink stands. No React imports.
export function rng(seed = Date.now()) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const newCup = () => ({ strength: 0, water: false, extra: 0, ice: false });
export const matches = (a, b) =>
  a.strength === b.strength && a.water === b.water && a.extra === b.extra && a.ice === b.ice;

export const levelSpec = (number, endless = false) => ({
  number,
  endless,
  duration: 75 + Math.min(number, 10) * 3,
  goal: Math.min(160, 90 + number * 10),
  spawnEvery: Math.max(3.5, 9 - number * 0.3),
  patience: Math.max(28, 45 - number * 0.9),
  seats: number < 3 ? 2 : number < 6 ? 3 : 4,
  maxStrength: number < 2 ? 2 : 3,
  extras: number >= 3,
  ice: number >= 5,
  maxItems: number < 7 ? 1 : 2,
});

export class ServeEngine {
  constructor(spec, { iced = false, relaxed = false, upgrades = {}, seed } = {}) {
    this.spec = spec;
    this.iced = iced;
    this.relaxed = relaxed;
    this.brewTime = 6 - 1.4 * (upgrades.brew || 0);
    this.potSize = 8 + 3 * (upgrades.pot || 0);
    this.traySize = 2 + (upgrades.tray || 0);
    this.patienceBoost = 1 + 0.15 * (upgrades.seat || 0);
    this.tipBoost = 1 + 0.2 * (upgrades.tip || 0);
    this.random = rng(seed);
    this.pot = this.potSize;
    this.timeLeft = spec.duration;
    this.brewing = 0;
    this.spawnIn = 0.5;
    this.coins = this.served = this.lost = this.combo = this.owed = this.seated = 0;
    this.cup = newCup();
    this.tray = [];
    this.customers = [];
  }
  get over() {
    return this.spec.endless ? this.lost >= 3 : this.timeLeft <= 0;
  }
  get stars() {
    const g = this.spec.goal;
    return this.coins >= g * 1.6 ? 3 : this.coins >= g * 1.25 ? 2 : this.coins >= g ? 1 : 0;
  }
  tick(dt) {
    if (this.over || !(dt > 0)) return;
    dt = Math.min(dt, 0.25); // a stalled frame must not skip ahead
    this.timeLeft += this.spec.endless ? dt : -dt;
    if (this.brewing > 0) {
      this.brewing -= dt;
      if (this.brewing <= 0) {
        this.brewing = 0;
        this.pot = this.potSize;
      }
    }
    if (!this.relaxed) {
      this.customers.forEach((c) => (c.left -= dt));
      const gone = this.customers.filter((c) => c.left <= 0).length;
      if (gone) {
        this.customers = this.customers.filter((c) => c.left > 0);
        this.lost += gone;
        this.combo = 0;
      }
    }
    if (!this.customers.length) this.spawnIn = Math.min(this.spawnIn, 1.2);
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 && this.customers.length < this.spec.seats) {
      this.customers.push(this.newCustomer());
      const ramp = this.spec.endless ? Math.max(0.5, 1 - this.served * 0.01) : 1;
      this.spawnIn = this.spec.spawnEvery * ramp;
    }
    if (this.over) {
      this.coins += this.owed; // tabs are settled at closing time
      this.owed = 0;
    }
  }
  int(n) {
    return Math.floor(this.random() * n);
  }
  newCustomer() {
    const taken = new Set(this.customers.map((c) => c.seat));
    let seat = 0;
    while (taken.has(seat)) seat++;
    const s = this.spec;
    const order = Array.from({ length: 1 + this.int(s.maxItems) }, () => ({
      strength: 1 + this.int(s.maxStrength),
      water: true,
      extra: s.extras ? this.int(3) : 0,
      ice: this.iced && s.ice && this.random() < 0.5,
    }));
    const patience = s.patience * this.patienceBoost;
    this.seated++;
    return { id: this.seated, seat, order, patience, left: patience, face: this.int(6), credit: this.seated % 5 === 0 };
  }
  addShot() {
    if (this.pot <= 0 || this.brewing > 0 || this.cup.strength >= 3 || this.cup.water) return false;
    this.cup.strength++;
    this.pot--;
    return true;
  }
  addWater() {
    if (!this.cup.strength || this.cup.water) return false;
    this.cup.water = true;
    return true;
  }
  addExtra() {
    if (!this.cup.strength || this.cup.extra >= 2) return false;
    this.cup.extra++;
    return true;
  }
  toggleIce() {
    if (!this.iced || !this.cup.strength) return false;
    this.cup.ice = !this.cup.ice;
    return true;
  }
  brew() {
    if (this.brewing > 0 || this.pot === this.potSize) return false;
    this.brewing = this.brewTime;
    return true;
  }
  trash() {
    this.cup = newCup();
    return true;
  }
  toTray() {
    if (!this.cup.strength || !this.cup.water || this.tray.length >= this.traySize) return false;
    this.tray.push(this.cup);
    this.cup = newCup();
    return true;
  }
  removeFromTray(i) {
    if (i >= 0 && i < this.tray.length) this.tray.splice(i, 1);
  }
  /** 'ok' | 'wrong' | 'nothing' */
  serve(c) {
    if (!c || !this.customers.includes(c)) return 'nothing';
    let moved = false;
    for (let i = 0; i < this.tray.length; ) {
      const hit = c.order.findIndex((o) => matches(this.tray[i], o));
      if (hit < 0) {
        i++;
        continue;
      }
      const [d] = this.tray.splice(i, 1);
      c.order.splice(hit, 1);
      moved = true;
      const pay = 8 + d.strength + d.extra + (d.ice ? 2 : 0);
      if (c.credit) this.owed += Math.round(pay * 1.5);
      else this.coins += pay;
    }
    if (!moved) {
      this.combo = 0;
      return this.tray.length ? 'wrong' : 'nothing';
    }
    if (!c.order.length) {
      this.combo++;
      this.served++;
      const mood = Math.max(0, Math.min(1, c.left / c.patience));
      this.coins += Math.round(mood * 6 * this.tipBoost) + Math.min(this.combo, 5);
      this.customers = this.customers.filter((x) => x !== c);
    }
    return 'ok';
  }
}
