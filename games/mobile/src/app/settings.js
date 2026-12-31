import { Switch, Text, View } from 'react-native';
import { Button, s, Screen } from '../ui/kit';
import { GAME, useGame } from '../ui/state';

export default function Settings() {
  const { data: d, save, t, lang } = useGame();
  const toggle = (key, label) => (
    <View style={s.item}>
      <Text style={{ fontSize: 16, flex: 1 }}>{label}</Text>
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
      <Text>{t('Veriler cihazında kalır. Reklam, takip yok.', 'Data stays on your device. No ads, no tracking.')}</Text>
    </Screen>
  );
}
