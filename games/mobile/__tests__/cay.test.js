global.GAME_UNDER_TEST = 'cay';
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

test.each(["Bölümler", "Geliştir", "Mağaza", "Başarılar", "Ayarlar"])('menu page %s opens', async (name) => {
  await open();
  await press(app.screen.getByText(name));
  expect(app.screen.queryByText('⚠️ Retry / Tekrar dene')).toBeNull();
});

test('play a round to the end', async () => {
  await open();
  await press(app.screen.getByText('Bölüm 1'));
  await press(app.screen.getByTestId('start'));
  await run(1500);
  await press(app.screen.getByTestId('seat0'));
  expect(app.screen.getByText('Önce tepsiye koy.')).toBeTruthy();
  for (const id of ['shot', 'water', 'totray']) await press(app.screen.getByTestId(id));
  expect(app.screen.getByTestId('tray0')).toBeTruthy();
  await press(app.screen.getByTestId('pause'));
  expect(app.screen.getByText('Duraklatıldı')).toBeTruthy();
  await press(app.screen.getByText('Devam'));
  await run(100000);
  expect(app.screen.getByText('Tekrar dene!')).toBeTruthy();
  await press(app.screen.getByText('Menü'));
  expect(app.screen.getByText('Bölümler')).toBeTruthy();
});

test('delete my data asks twice and resets progress', async () => {
  await open();
  await press(app.screen.getByText(/Günlük hediye/));
  await press(app.screen.getByText('Ayarlar'));
  await press(app.screen.getByTestId('erase'));
  expect(app.screen.getByText('Emin misin? Tekrar dokun')).toBeTruthy();
  expect(app.screen.getByText('40')).toBeTruthy();
  await press(app.screen.getByTestId('erase'));
  expect(app.screen.getAllByText('0').length).toBeGreaterThan(0);
  expect(app.screen.queryByText('40')).toBeNull();
});
