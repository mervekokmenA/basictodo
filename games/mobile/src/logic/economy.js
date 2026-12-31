export const PRODUCTS = [
  { id: 'coins_small', coins: 500, consumable: true, tr: '500 altın', en: '500 coins' },
  { id: 'coins_medium', coins: 1800, consumable: true, tr: '1800 altın', en: '1800 coins' },
  { id: 'coins_large', coins: 5000, consumable: true, tr: '5000 altın', en: '5000 coins' },
  { id: 'starter_pack', coins: 1000, consumable: false, tr: 'Başlangıç paketi', en: 'Starter pack' },
  { id: 'theme_gold', coins: 0, consumable: false, tr: 'Altın tema', en: 'Golden theme' },
];
export const UPGRADES = [
  ['brew', 'Hızlı demlik', 'Faster brew'],
  ['pot', 'Büyük demlik', 'Bigger pot'],
  ['tray', 'Büyük tepsi', 'Bigger tray'],
  ['seat', 'Rahat tabure', 'Comfy stools'],
  ['tip', 'Bahşiş kutusu', 'Tip jar'],
];
export const upgradeCost = (level) => 120 * (level + 1) ** 2;

export const ACHIEVEMENTS = [
  ['first', 'İlk servis', 'First order', (d) => d.served + d.delivered >= 1],
  ['fifty', '50 sipariş', '50 orders', (d) => d.served + d.delivered >= 50],
  ['level10', '10. bölüm', 'Reach level 10', (d) => d.level > 10],
  ['rich', '2000 altın', '2000 coins', (d) => d.coins >= 2000],
  ['week', '7 gün üst üste', '7-day streak', (d) => d.streak >= 7],
  ['reno', 'Apartmanı yenile', 'Renovate the building', (d) => d.renovation >= 8],
];
export function award(d) {
  for (const [id, , , test] of ACHIEVEMENTS)
    if (!d.achievements.includes(id) && test(d)) {
      d.achievements.push(id);
      d.coins += 50;
    }
}

export const epochDay = (n = new Date()) => Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000);
/** Today's gift, or 0 if taken (or the clock went backwards). */
export function dailyReward(d, now) {
  const day = epochDay(now);
  if (day <= d.daily) return 0;
  const streak = day === d.daily + 1 ? d.streak + 1 : 1;
  return 40 + 20 * Math.min(6, streak - 1);
}
export function claimDaily(d, now) {
  const reward = dailyReward(d, now);
  if (!reward) return 0;
  const day = epochDay(now);
  d.streak = day === d.daily + 1 ? d.streak + 1 : 1;
  d.daily = day;
  d.coins += reward;
  return reward;
}
/** Idempotent: one receipt grants once. */
export function grant(d, productId, receipt) {
  const p = PRODUCTS.find((x) => x.id === productId);
  if (!p || !receipt || d.granted.includes(receipt)) return false;
  d.granted.push(receipt);
  if (p.consumable || !d.owned.includes(productId)) d.coins += p.coins;
  if (!p.consumable && !d.owned.includes(productId)) d.owned.push(productId);
  return true;
}
