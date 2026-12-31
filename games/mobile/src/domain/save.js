/**
 * Save data model, version 1.
 *   coins, level, stars{level: 0-3}, upgrades{id: 0-3}
 *   owned[productId]   permanent purchases
 *   granted[receipt]   purchases already paid out (makes granting idempotent)
 *   board[36], orders[], energy, energyStamp, renovation, delivered   (merge game)
 *   streak, daily, achievements[], served, endless
 *   lang, sound, haptics, relaxed, tutorial   (settings)
 */
export const SCHEMA_VERSION = 1;

/** One step per old version: MIGRATIONS[1] turns v1 data into v2. */
const MIGRATIONS = {};
export function migrate(raw, steps = MIGRATIONS) {
  let data = raw;
  for (let v = data.v ?? 1; steps[v]; v++) data = { ...steps[v](data), v: v + 1 };
  return data;
}

export const blank = () => ({
  v: SCHEMA_VERSION, coins: 0, level: 1, stars: {}, upgrades: {}, owned: [], granted: [], achievements: [],
  served: 0, endless: 0, streak: 0, daily: 0, lang: '', sound: true, haptics: true,
  relaxed: false, tutorial: false, board: [], orders: [], energy: 100, energyStamp: 0,
  renovation: 0, delivered: 0,
});

/** Accepts only known fields with the right type and range. */
export function sanitize(input) {
  const d = blank();
  if (!input || typeof input !== 'object') return d;
  const raw = migrate(input);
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
