import { router } from 'expo-router';
import { View } from 'react-native';
import { Button, Screen } from '../ui/kit';
import { useGame } from '../state/game';

export default function Levels() {
  const { data: d } = useGame();
  return (
    <Screen title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {Array.from({ length: d.level + 4 }, (_, i) => i + 1).map((n) => (
          <Button key={n} tonal disabled={n > d.level} style={{ width: 76 }} label={`${n}\n${'★'.repeat(d.stars[n] || 0)}`} onPress={() => router.push(`/serve?level=${n}`)} />
        ))}
      </View>
    </Screen>
  );
}
