global.GAME_UNDER_TEST = 'basket';
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-font', () => ({ ...jest.requireActual('expo-font'), useFonts: () => [true, null] }));
jest.mock('expo-secure-store', () => ({ getItemAsync: async () => 'test-key', setItemAsync: async () => {} }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: async () => {} }));
jest.mock('expo-crypto', () => ({ getRandomBytes: (n) => new Uint8Array(n) }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'tr' }] }));
jest.mock('expo-audio', () => ({ createAudioPlayer: () => ({ play() {}, seekTo() {} }) }));
jest.mock('expo-haptics', () => ({ selectionAsync: async () => {}, notificationAsync: async () => {}, NotificationFeedbackType: {} }));
jest.mock('expo-iap', () => ({
  initConnection: async () => true, endConnection: async () => {},
  fetchProducts: async () => [], getAvailablePurchases: async () => [], getPendingTransactionsIOS: async () => [],
  purchaseUpdatedListener: () => ({ remove() {} }), purchaseErrorListener: () => ({ remove() {} }),
}));
jest.mock('expo-constants', () => {
  const actual = jest.requireActual('expo-constants');
  return {
    __esModule: true,
    ...actual,
    default: new Proxy(actual.default, {
      get: (o, k) => (k === 'expoConfig' ? { scheme: 'lezzet', extra: { game: global.GAME_UNDER_TEST, market: 'play', apiUrl: 'https://api.test', verifyPublicKey: 'a'.repeat(64) } } : o[k]),
    }),
  };
});

const app = require('./helpers/app');
const { run, press, open } = app;

beforeEach(() => jest.useFakeTimers());

test.each(["Mağaza", "Başarılar", "Ayarlar"])('menu page %s opens', async (name) => {
  await open();
  await press(app.screen.getByText(name));
  expect(app.screen.queryByText('⚠️ Retry / Tekrar dene')).toBeNull();
});

test('pantry takes energy and fills the board', async () => {
  await open();
  await press(app.screen.getByText('Oyna'));
  await press(app.screen.getByTestId('start'));
  for (let i = 0; i < 6; i++) await press(app.screen.getByTestId('spawn_veg'));
  expect(app.screen.getByText(/^9\d$/)).toBeTruthy();
});
