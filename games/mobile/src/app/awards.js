import { View } from 'react-native';
import { ACHIEVEMENTS } from '../logic/economy';
import { s, Screen, T } from '../ui/kit';
import { useGame } from '../ui/state';

export default function Awards() {
  const { data: d, t } = useGame();
  return (
    <Screen title>
      {ACHIEVEMENTS.map(([id, tr, en]) => (
        <View key={id} style={s.item}>
          <T style={{ fontSize: 16 }}>{d.achievements.includes(id) ? '🏆' : '🔒'} {t(tr, en)}</T>
          <T>+50 🪙</T>
        </View>
      ))}
    </Screen>
  );
}
