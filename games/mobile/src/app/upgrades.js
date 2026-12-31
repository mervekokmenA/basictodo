import { Text, View } from 'react-native';
import { upgradeCost, UPGRADES } from '../logic/economy';
import { play } from '../ui/audio';
import { Button, s, Screen } from '../ui/kit';
import { useGame } from '../ui/state';

export default function Upgrades() {
  const { data: d, save, t } = useGame();
  return (
    <Screen title>
      {UPGRADES.map(([id, tr, en]) => {
        const level = d.upgrades[id] || 0;
        const cost = upgradeCost(level);
        return (
          <View key={id} style={s.item}>
            <View>
              <Text style={{ fontSize: 16 }}>{t(tr, en)}</Text>
              <Text>{'●'.repeat(level) + '○'.repeat(3 - level)}</Text>
            </View>
            <Button
              small
              testID={`buy-${id}`}
              label={level >= 3 ? 'MAX' : `🪙 ${cost}`}
              disabled={level >= 3 || d.coins < cost}
              onPress={() => {
                d.coins -= cost;
                d.upgrades[id] = level + 1;
                play('coin');
                save();
              }}
            />
          </View>
        );
      })}
    </Screen>
  );
}
