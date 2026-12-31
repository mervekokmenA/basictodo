// One codebase, three apps: GAME=cay|coffee|basket
const GAMES = { cay: 'Çay Ocağı', coffee: 'Coffee Cart', basket: 'Basket Bistro' };
const game = process.env.GAME || 'cay';
if (!GAMES[game]) throw new Error(`Unknown GAME: ${game}`);

module.exports = {
  expo: {
    name: GAMES[game],
    slug: `lezzet-${game}`,
    scheme: `lezzet-${game}`,
    version: '1.0.0',
    orientation: 'portrait',
    platforms: ['ios', 'android'],
    icon: `./assets/games/${game}/icon.png`,
    userInterfaceStyle: 'light',
    ios: { bundleIdentifier: `com.mervekokmen.lezzetgames.${game}`, supportsTablet: false },
    android: { package: `com.mervekokmen.lezzet_games.${game}`, allowBackup: false },
    plugins: ['expo-router', 'expo-secure-store', ['expo-audio', { microphonePermission: false, recordAudioAndroid: false }], 'expo-localization', 'expo-iap'],
    extra: {
      game,
      market: process.env.MARKET || 'play',
      verifyUrl: process.env.VERIFY_URL || '',
    },
  },
};
