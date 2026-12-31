import { View } from 'react-native';
import { LINKS } from '../config/env';
import { openLink } from '../services/links';
import { PRODUCTS } from '../domain/economy';
import { useShop } from '../state/shop';
import { Button, s, Screen, T } from '../ui/kit';
import { useGame } from '../state/game';

export default function Shop() {
  const { data: d, t } = useGame();
  const { available, prices, message, busy, buy, restore } = useShop();
  const messages = {
    unverified: t('Ödeme doğrulanamadı. Tekrar denenecek.', 'Payment not verified yet. Will retry.'),
    rejected: t('Mağaza bu satın alımı onaylamadı.', 'The store did not confirm this purchase.'),
    pending: t('Ödeme onay bekliyor.', 'Payment is pending approval.'),
    error: t('Satın alma başarısız.', 'Purchase failed.'),
  };
  return (
    <Screen title>
      {!available && <T>{t('Mağaza şu an kapalı.', 'Store is unavailable.')}</T>}
      {message && <T style={{ color: '#b00' }}>{messages[message]}</T>}
      {PRODUCTS.map((p) => {
        const owned = !p.consumable && d.owned.includes(p.id);
        return (
          <View key={p.id} style={s.item}>
            <T style={{ fontSize: 16 }}>{t(p.tr, p.en)}</T>
            <Button small label={owned ? '✓' : prices[p.id] || '—'} disabled={owned || busy || !available || !prices[p.id]} onPress={() => buy(p.id)} />
          </View>
        );
      })}
      <Button tonal label={t('Satın alımları geri yükle', 'Restore purchases')} disabled={!available || busy} onPress={restore} />
      <T style={{ fontSize: 12 }}>
        {t('Ödeme mağaza hesabından alınır. Altın gerçek paraya çevrilmez.', 'Payment is charged to your store account. Coins have no cash value.')}
      </T>
      {LINKS && (
        <View style={s.row}>
          <Button small tonal style={{ flex: 1 }} label={t('Koşullar', 'Terms')} onPress={() => openLink(LINKS.terms)} />
          <Button small tonal style={{ flex: 1 }} label={t('Gizlilik', 'Privacy')} onPress={() => openLink(LINKS.privacy)} />
        </View>
      )}
    </Screen>
  );
}
