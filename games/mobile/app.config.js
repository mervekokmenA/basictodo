// One codebase, three apps: GAME=cay|coffee|basket
const GAMES = { cay: 'Çay Ocağı', coffee: 'Coffee Cart', basket: 'Basket Bistro' };
const BACKGROUND = { cay: '#176f72', coffee: '#e08a3c', basket: '#6cc0ea' };
const game = process.env.GAME || 'cay';
if (!GAMES[game]) throw new Error(`Unknown GAME: ${game}`);
const market = process.env.MARKET || 'play';
const apiUrl = process.env.API_URL || '';
const verifyPublicKey = process.env.VERIFY_PUBLIC_KEY || '';

// A store build without a payment server would silently have no shop.
if (process.env.EAS_BUILD_PROFILE?.startsWith('production') && market === 'play' && !(apiUrl.startsWith('https://') && /^[0-9a-f]{64}$/.test(verifyPublicKey)))
  throw new Error('Set API_URL and VERIFY_PUBLIC_KEY before a production build (see store/YAYIN.md)');

const assets = `./assets/games/${game}`;
const projectId = process.env[`EAS_PROJECT_ID_${game.toUpperCase()}`];

module.exports = {
  expo: {
    name: GAMES[game],
    slug: `lezzet-${game}`,
    scheme: `lezzet-${game}`,
    version: '1.0.0',
    orientation: 'portrait',
    platforms: ['ios', 'android'],
    icon: `${assets}/icon.png`,
    userInterfaceStyle: 'light',
    ios: {
      bundleIdentifier: `com.mervekokmen.lezzetgames.${game}`,
      supportsTablet: false,
      config: { usesNonExemptEncryption: false },
      infoPlist: { NSAppTransportSecurity: { NSAllowsArbitraryLoads: false } },
      privacyManifests: {
        NSPrivacyTracking: false,
        NSPrivacyCollectedDataTypes: [
          {
            NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypePurchaseHistory',
            NSPrivacyCollectedDataTypeLinked: false,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
          },
          {
            NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeDeviceID',
            NSPrivacyCollectedDataTypeLinked: false,
            NSPrivacyCollectedDataTypeTracking: false,
            NSPrivacyCollectedDataTypePurposes: ['NSPrivacyCollectedDataTypePurposeAppFunctionality'],
          },
        ],
        NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] }],
      },
    },
    android: {
      package: `com.mervekokmen.lezzet_games.${game}`,
      allowBackup: false,
      adaptiveIcon: { foregroundImage: `${assets}/adaptive.png`, backgroundColor: BACKGROUND[game] },
      // Libraries ask for these; the games do not use them.
      blockedPermissions: [
        'android.permission.RECORD_AUDIO',
        'android.permission.FOREGROUND_SERVICE',
        'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
        'android.permission.MODIFY_AUDIO_SETTINGS',
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.USE_BIOMETRIC',
        'android.permission.USE_FINGERPRINT',
      ],
    },
    plugins: [
      'expo-router',
      ['expo-secure-store', { faceIDPermission: false }],
      ['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }],
      'expo-localization',
      'expo-iap',
      'expo-web-browser',
      ['expo-splash-screen', { image: `${assets}/adaptive.png`, imageWidth: 240, backgroundColor: BACKGROUND[game] }],
      ['expo-build-properties', { android: { enableMinifyInReleaseBuilds: true, enableShrinkResourcesInReleaseBuilds: true, usesCleartextTraffic: false } }],
    ],
    extra: { game, market, apiUrl, verifyPublicKey, ...(projectId && { eas: { projectId } }) },
  },
};
