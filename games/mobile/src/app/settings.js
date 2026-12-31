import { useState } from 'react';
import { Switch, View } from 'react-native';
import { LINKS } from '../config/env';
import { openLink } from '../services/links';
import { Button, s, Screen, T } from '../ui/kit';
import { GAME } from '../config/env';
import { useGame } from '../state/game';

export default function Settings() {
  const { data: d, save, erase, t, lang } = useGame();
  const [confirm, setConfirm] = useState(false);
  const toggle = (key, label) => (
    <View style={s.item}>
      <T style={{ fontSize: 16, flex: 1 }}>{label}</T>
      <Switch
        testID={key}
        value={d[key]}
        onValueChange={(v) => {
          d[key] = v;
          save();
        }}
      />
    </View>
  );
  return (
    <Screen title>
      {toggle('sound', t('Ses', 'Sound'))}
      {toggle('haptics', t('Titreşim', 'Vibration'))}
      {GAME !== 'basket' && toggle('relaxed', t('Rahat mod: müşteri beklemeye devam eder', 'Relaxed mode: customers never leave'))}
      <View style={s.row}>
        {['tr', 'en'].map((l) => (
          <Button
            key={l}
            tonal={lang !== l}
            style={{ flex: 1 }}
            label={l === 'tr' ? 'Türkçe' : 'English'}
            onPress={() => {
              d.lang = l;
              save();
            }}
          />
        ))}
      </View>
      <T>{t('Veriler cihazında kalır. Reklam, takip yok.', 'Data stays on your device. No ads, no tracking.')}</T>
      {LINKS &&
        [['privacy', 'Gizlilik politikası', 'Privacy policy'], ['terms', 'Kullanım koşulları', 'Terms of use'], ['support', 'Destek', 'Support']].map(([key, tr, en]) => (
          <Button key={key} tonal label={t(tr, en)} onPress={() => openLink(LINKS[key])} />
        ))}
      <Button
        tonal
        testID="erase"
        label={confirm ? t('Emin misin? Tekrar dokun', 'Sure? Tap again') : t('Verilerimi sil', 'Delete my data')}
        onPress={async () => {
          if (confirm) await erase();
          setConfirm(!confirm);
        }}
      />
    </Screen>
  );
}
