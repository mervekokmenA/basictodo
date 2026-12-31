import { View } from 'react-native';
import { PRODUCTS } from '../logic/economy';
import { useShop } from '../ui/iap';
import { Button, s, Screen, T } from '../ui/kit';
import { useGame } from '../ui/state';

export default function Shop() {
  const { data: d, t } = useGame();
  const { available, prices, message, buy, restore } = useShop();
  return (
    <Screen title>
      {!available && <T>{t('Mağaza şu an kapalı.', 'Store is unavailable.')}</T>}
      {message && (
        <T style={{ color: 'red' }}>
          {message === 'unverified' ? t('Ödeme doğrulanamadı. Tekrar denenecek.', 'Payment not verified yet. Will retry.') : t('Satın alma başarısız.', 'Purchase failed.')}
        </T>
      )}
      {PRODUCTS.map((p) => {
        const owned = !p.consumable && d.owned.includes(p.id);
        return (
          <View key={p.id} style={s.item}>
            <T style={{ fontSize: 16 }}>{t(p.tr, p.en)}</T>
            <Button small label={owned ? '✓' : prices[p.id] || '—'} disabled={owned || !available || !prices[p.id]} onPress={() => buy(p.id)} />
          </View>
        );
      })}
      <Button tonal label={t('Satın alımları geri yükle', 'Restore purchases')} disabled={!available} onPress={restore} />
    </Screen>
  );
}
