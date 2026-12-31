import { blank, sanitize, SaveRepository } from '../src/logic/data';
import { newDrop, step } from '../src/logic/drop';
import { award, claimDaily, grant } from '../src/logic/economy';
import { levelSpec, matches, ServeEngine, rng } from '../src/logic/engine';
import { ENERGY_SECONDS, MAX_ENERGY, MergeGame } from '../src/logic/merge';
import { settle, verifyPurchase } from '../src/logic/purchases';

/** Plays like a person: one action every `react` seconds. */
function bot(level, { iced = false, react = 0.7, seed = 1 } = {}) {
  const g = new ServeEngine(levelSpec(level), { iced, seed });
  let wait = 0;
  while (!g.over) {
    g.tick(0.1);
    wait -= 0.1;
    if (wait > 0) continue;
    wait = react;
    if (!g.customers.length) continue;
    const c = g.customers.reduce((a, b) => (a.left < b.left ? a : b));
    const want = c.order[0];
    const cup = g.cup;
    if (g.tray.some((d) => c.order.some((o) => matches(d, o)))) g.serve(c);
    else if (g.tray.length >= g.traySize) g.removeFromTray(0);
    else if (cup.strength < want.strength && !cup.water) {
      if (!g.addShot() && g.brewing === 0) g.brew();
    } else if (cup.strength !== want.strength || cup.extra > want.extra) g.trash();
    else if (cup.extra < want.extra) g.addExtra();
    else if (cup.ice !== want.ice) g.toggleIce();
    else if (!cup.water) g.addWater();
    else g.toTray();
  }
  return g;
}

describe('drink stand', () => {
  test('levels 1-30 are winnable in both games', () => {
    for (let level = 1; level <= 30; level++)
      for (const iced of [false, true]) {
        const wins = [1, 2, 3, 4, 5].filter((seed) => bot(level, { iced, seed }).stars > 0).length;
        expect({ level, iced, ok: wins >= 3 }).toEqual({ level, iced, ok: true });
      }
  });
  test('slow beginners pass the first levels; idle players lose', () => {
    for (let level = 1; level <= 4; level++) expect(bot(level, { react: 1.6 }).stars).toBeGreaterThan(0);
    const g = new ServeEngine(levelSpec(1), { seed: 1 });
    while (!g.over) g.tick(0.2);
    expect(g.stars).toBe(0);
    expect(g.lost).toBeGreaterThan(0);
  });
  test('rules', () => {
    const g = new ServeEngine(levelSpec(1), { seed: 1 });
    expect([g.addWater(), g.toTray(), g.brew()]).toEqual([false, false, false]);
    g.addShot();
    g.addWater();
    expect(g.addShot()).toBe(false);
    expect(g.toTray()).toBe(true);
    g.tick(100);
    expect(g.timeLeft).toBeGreaterThan(70);
    expect(rng(5)()).toBe(rng(5)());
  });
  test('relaxed customers stay; endless ends after three lost', () => {
    const r = new ServeEngine(levelSpec(3), { relaxed: true, seed: 1 });
    while (!r.over) r.tick(0.25);
    expect(r.lost).toBe(0);
    const e = new ServeEngine(levelSpec(8, true), { seed: 1 });
    for (let i = 0; i < 5000 && !e.over; i++) e.tick(0.25);
    expect(e.over).toBe(true);
  });
});

describe('basket', () => {
  test('merge, deliver, renovate', () => {
    const d = blank();
    const g = new MergeGame(d, { now: 1000 });
    d.board[0] = d.board[1] = 'veg:1';
    expect(g.drop(0, 1)).toBe(true);
    expect(d.board[1]).toBe('veg:2');
    d.board[2] = d.orders[0];
    expect(g.complete(0, 1)).toBeGreaterThan(0);
    expect(d.orders).toHaveLength(3);
    expect(g.complete(9, 1)).toBe(0);
    d.coins = 80;
    expect([g.renovate(), g.renovate()]).toEqual([true, false]);
  });
  test('energy, clock rewind, junk and full board', () => {
    const d = { ...blank(), energy: 0, energyStamp: 1000, board: Array(36).fill('junk') };
    const g = new MergeGame(d, { now: 1000 + ENERGY_SECONDS * 3 });
    expect(d.energy).toBe(3);
    expect(d.board.every((x) => x === null)).toBe(true);
    g.regen(5);
    expect(d.energy).toBe(3);
    g.regen(5 + ENERGY_SECONDS * 1000);
    expect(d.energy).toBe(MAX_ENERGY);
    d.board = Array(36).fill('veg:5');
    expect(g.spawn('veg')).toBe(false);
    expect(g.drop(0, 1)).toBe(false);
    expect(g.sell(0)).toBe(5);
  });
  test('the drop is always winnable', () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = newDrop(rng(seed));
      s.holding = true;
      s.target = s.goal;
      for (let i = 0; i < 2000 && !s.done; i++) step(s, 0.016);
      expect({ seed, done: s.done }).toEqual({ seed, done: true });
    }
  });
});

describe('save and purchases', () => {
  const memory = () => {
    const m = new Map();
    return { m, getItem: async (k) => m.get(k) ?? null, setItem: async (k, v) => void m.set(k, v) };
  };
  test('tampered save falls back to backup', async () => {
    const storage = memory();
    const repo = new SaveRepository(storage, 'k');
    await repo.store({ ...blank(), coins: 10 });
    await repo.store({ ...blank(), coins: 20 });
    expect((await repo.load()).coins).toBe(20);
    storage.m.set('game', storage.m.get('game').replace('coins\\":20', 'coins\\":999'));
    expect((await repo.load()).coins).toBe(10);
    expect(repo.recovered).toBe(true);
    storage.m.set('game', '{{');
    storage.m.set('game.bak', 'x');
    expect((await repo.load()).coins).toBe(0);
  });
  test('wrong types are rejected', () => {
    const d = sanitize({ coins: 'many', level: -5, stars: 7, upgrades: { brew: 99 }, board: 'x' });
    expect([d.coins, d.level, d.upgrades.brew, d.board]).toEqual([0, 1, 3, []]);
  });
  test('grant once, daily once, achievements once', () => {
    const d = blank();
    expect([grant(d, 'coins_small', 'r1'), grant(d, 'coins_small', 'r1'), grant(d, 'x', 'r2')]).toEqual([true, false, false]);
    expect(d.coins).toBe(500);
    const day = new Date(2027, 0, 10);
    expect([claimDaily(d, day), claimDaily(d, day), claimDaily(d, new Date(2027, 0, 11)), claimDaily(d, day)]).toEqual([40, 0, 60, 0]);
    d.served = 1;
    award(d);
    award(d);
    expect(d.coins).toBe(500 + 100 + 50);
  });
  test('verification fails closed', async () => {
    const good = { url: 'https://x', platform: 'ios', packageName: 'p', productId: 'coins_small', token: 't' };
    expect(await verifyPurchase({ ...good, url: 'http://x' })).toBe(false);
    expect(await verifyPurchase(good, async () => { throw new Error('offline'); })).toBe(false);
    expect(await verifyPurchase(good, async () => ({ ok: true, json: async () => ({ valid: true }) }))).toBe(true);
  });
  test('only a verified purchase is granted and finished', async () => {
    const data = blank();
    const finish = jest.fn();
    const reply = (valid) => async () => ({ ok: true, json: async () => ({ valid }) });
    const base = { platform: 'android', packageName: 'p', url: 'https://x', data, save: jest.fn(), finish };
    const purchase = { productId: 'coins_small', purchaseToken: 'tok', purchaseState: 'purchased' };
    expect(await settle(purchase, { ...base, fetchFn: reply(false) })).toBe('unverified');
    expect([data.coins, finish.mock.calls.length]).toEqual([0, 0]);
    expect(await settle(purchase, { ...base, fetchFn: reply(true) })).toBe('ok');
    expect([data.coins, finish.mock.calls[0][0].isConsumable]).toEqual([500, true]);
    expect(await settle({ ...purchase, purchaseState: 'pending' }, base)).toBe('pending');
  });
});
