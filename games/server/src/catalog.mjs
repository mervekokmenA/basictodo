// What we sell, and which apps may ask. Must match the app and both store consoles.
export const PRODUCTS = {
  coins_small: { consumable: true },
  coins_medium: { consumable: true },
  coins_large: { consumable: true },
  starter_pack: { consumable: false },
  theme_gold: { consumable: false },
};
const GAMES = ['cay', 'coffee', 'basket'];
export const PACKAGES = GAMES.map((g) => `com.mervekokmen.lezzet_games.${g}`);
export const BUNDLES = GAMES.map((g) => `com.mervekokmen.lezzetgames.${g}`);
