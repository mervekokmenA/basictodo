import { Baloo2_600SemiBold } from '@expo-google-fonts/baloo-2/600SemiBold';
import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShopProvider } from '../ui/iap';
import { GameProvider, useGame } from '../ui/state';
import { CREAM, F, theme } from '../ui/theme';

function Screens() {
  const { t } = useGame();
  const title = (tr, en) => ({ title: t(tr, en) });
  return (
    <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: theme.dark }, headerTintColor: '#fff', headerTitleStyle: { fontFamily: F.bold }, contentStyle: { backgroundColor: CREAM } }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="serve" options={{ headerShown: false, gestureEnabled: false }} />
      <Stack.Screen name="levels" options={title('Bölümler', 'Levels')} />
      <Stack.Screen name="upgrades" options={title('Geliştir', 'Upgrades')} />
      <Stack.Screen name="shop" options={title('Mağaza', 'Shop')} />
      <Stack.Screen name="awards" options={title('Başarılar', 'Achievements')} />
      <Stack.Screen name="settings" options={title('Ayarlar', 'Settings')} />
      <Stack.Screen name="basket" options={title('Mutfak', 'Kitchen')} />
    </Stack>
  );
}

export function ErrorBoundary({ retry }) {
  return (
    <Pressable onPress={retry} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>⚠️ Retry / Tekrar dene</Text>
    </Pressable>
  );
}

export default function Layout() {
  // A missing font must never block the game.
  const [loaded, failed] = useFonts({ Baloo2_600SemiBold, Baloo2_800ExtraBold });
  if (!loaded && !failed) return null;
  return (
    <SafeAreaProvider>
      <GameProvider>
        <ShopProvider>
          <StatusBar style="dark" />
          <Screens />
        </ShopProvider>
      </GameProvider>
    </SafeAreaProvider>
  );
}
