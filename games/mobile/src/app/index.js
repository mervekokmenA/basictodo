import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { claimDaily, dailyReward } from '../domain/economy';
import { Coin, Drink, Food } from '../ui/art';
import { play } from '../services/audio';
import { shopEnabled } from '../config/env';
import { Button, Pill, s, T } from '../ui/kit';
import { Skyline } from '../ui/scenes';
import { GAME } from '../config/env';
import { useGame } from '../state/game';
import { F, theme } from '../ui/theme';

export default function Home() {
  const { data: d, save, t, saveFailed, recovered } = useGame();
  const go = (href) => () => {
    play('tap');
    router.push(href);
  };
  const reward = dailyReward(d);
  const titles = { cay: t('Çay Ocağı', 'Tea Stall'), coffee: t('Kahve Arabası', 'Coffee Cart'), basket: t('Sepet Mutfağı', 'Basket Bistro') };
  return (
    <View style={{ flex: 1 }}>
      <Skyline />
      <SafeAreaView style={{ flex: 1 }}>
        <View style={[s.row, { justifyContent: 'flex-end', paddingHorizontal: 16 }]}>
          <Pill icon={<Coin size={32} />}>{d.coins}</Pill>
        </View>
        <ScrollView contentContainerStyle={[s.content, { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 34 }]}>
          <View style={{ alignItems: 'center' }}>
            <View style={styles.medal}>
              {GAME === 'basket' ? <Food id="bread:4" size={120} badge={false} /> : <Drink drink={{ strength: 2, water: true, extra: 0, ice: GAME === 'coffee' }} coffee={GAME === 'coffee'} size={86} />}
            </View>
            <View style={styles.banner}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{titles[GAME]}</Text>
            </View>
            {recovered && <T>{t('Kayıt onarıldı.', 'Save was repaired.')}</T>}
            {saveFailed && <T style={{ color: '#b00' }}>{t('Kayıt yazılamadı!', 'Could not save!')}</T>}
          </View>
          {GAME === 'basket' ? (
            <Button label={t('Oyna', 'Play')} onPress={go('/basket')} />
          ) : (
            <>
              <Button label={t(`Bölüm ${d.level}`, `Level ${d.level}`)} onPress={go(`/serve?level=${d.level}`)} />
              <Button tonal label={t('Bölümler', 'Levels')} onPress={go('/levels')} />
              {d.level > 5 && <Button tonal label={t(`Sonsuz (${d.endless})`, `Endless (${d.endless})`)} onPress={go('/serve?level=8&endless=1')} />}
              <Button tonal label={t('Geliştir', 'Upgrades')} onPress={go('/upgrades')} />
            </>
          )}
          {reward > 0 && (
            <Button
              tonal
              icon={<Coin size={24} />}
              label={t(`Günlük hediye +${reward}`, `Daily gift +${reward}`)}
              onPress={() => {
                claimDaily(d);
                play('coin');
                save();
              }}
            />
          )}
          {shopEnabled && <Button tonal label={t('Mağaza', 'Shop')} onPress={go('/shop')} />}
          <View style={s.row}>
            <Button small tonal style={{ flex: 1 }} label={t('Başarılar', 'Achievements')} onPress={go('/awards')} />
            <Button small tonal style={{ flex: 1 }} label={t('Ayarlar', 'Settings')} onPress={go('/settings')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  medal: { width: 150, height: 150, borderRadius: 75, backgroundColor: '#fff6e6', borderWidth: 7, borderColor: '#e2a50f', alignItems: 'center', justifyContent: 'center' },
  banner: { marginTop: -16, alignSelf: 'stretch', backgroundColor: theme.main, borderRadius: 20, borderWidth: 4, borderColor: '#fff', borderBottomWidth: 8, paddingHorizontal: 12 },
  title: { fontFamily: F.bold, fontSize: 36, color: '#fff', textAlign: 'center', textShadowColor: '#0007', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 1 },
});
