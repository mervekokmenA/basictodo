import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { claimDaily, dailyReward } from '../logic/economy';
import { Drink } from '../ui/art';
import { play } from '../ui/audio';
import { shopEnabled } from '../ui/iap';
import { Button, s } from '../ui/kit';
import { GAME, useGame } from '../ui/state';

export default function Home() {
  const { data: d, save, t, saveFailed, recovered } = useGame();
  const go = (href) => () => {
    play('tap');
    router.push(href);
  };
  const reward = dailyReward(d);
  const titles = { cay: t('Çay Ocağı', 'Tea Stall'), coffee: t('Kahve Arabası', 'Coffee Cart'), basket: t('Sepet Mutfağı', 'Basket Bistro') };
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={[s.content, { flexGrow: 1, justifyContent: 'center' }]}>
        <View style={{ alignItems: 'center' }}>
          {GAME === 'basket' ? (
            <Text style={{ fontSize: 90 }}>🧺</Text>
          ) : (
            <Drink drink={{ strength: 2, water: true, extra: 0, ice: GAME === 'coffee' }} coffee={GAME === 'coffee'} size={100} />
          )}
          <Text style={s.h1}>{titles[GAME]}</Text>
          <Text style={{ fontSize: 22 }}>🪙 {d.coins}</Text>
          {recovered && <Text>{t('Kayıt onarıldı.', 'Save was repaired.')}</Text>}
          {saveFailed && <Text style={{ color: 'red' }}>{t('Kayıt yazılamadı!', 'Could not save!')}</Text>}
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
            label={t(`Günlük hediye +${reward}`, `Daily gift +${reward}`)}
            onPress={() => {
              claimDaily(d);
              play('coin');
              save();
            }}
          />
        )}
        {shopEnabled && <Button tonal label={t('Mağaza', 'Shop')} onPress={go('/shop')} />}
        <Button tonal label={t('Başarılar', 'Achievements')} onPress={go('/awards')} />
        <Button tonal label={t('Ayarlar', 'Settings')} onPress={go('/settings')} />
      </ScrollView>
    </SafeAreaView>
  );
}
