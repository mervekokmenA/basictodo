import { useEffect, useRef, useState } from 'react';
import { BackHandler, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chainOf, COLS, item, MergeGame, RENOVATION, reward, ROWS, tierOf } from '../domain/merge';
import { Bolt, Coin, Food, foodName, Person } from '../ui/art';
import { play } from '../services/audio';
import { DropView } from '../ui/DropView';
import { Button, Overlay, Pill, s, T } from '../ui/kit';
import { ShopWall, Wood } from '../ui/scenes';
import { useGame } from '../state/game';
import { F, INK, theme } from '../ui/theme';

const NEIGHBOURS = ['Ayşe', 'Mr. Lee', 'Hasan', 'Maria', 'Zeynep', 'Sam'];

export default function Basket() {
  const { data: d, save, t } = useGame();
  const [game] = useState(() => new MergeGame(d));
  const [, setTick] = useState(0);
  const [help, setHelp] = useState(!d.tutorial);
  const [delivering, setDelivering] = useState(null);
  const [selected, setSelected] = useState(null);
  const [flash, setFlash] = useState('');
  const [cell, setCell] = useState(0);
  const live = useRef({});
  live.current = { cell, selected };

  useEffect(() => {
    const timer = setInterval(() => {
      game.regen();
      setTick((x) => x + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (delivering === null) return undefined;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setDelivering(null); // nothing is consumed
      return true;
    });
    return () => back.remove();
  }, [delivering]);

  function move(from, to) {
    const merged = game.drop(from, to);
    setSelected(null);
    play(merged ? 'coin' : 'tap');
    save();
  }
  /** A drag moves an item; two taps do the same. */
  function release(from, to) {
    const { selected } = live.current;
    if (from !== to) {
      if (d.board[from]) move(from, to);
    } else if (selected !== null && selected !== from && d.board[selected]) move(selected, from);
    else setSelected(d.board[from] ? from : null);
  }
  const start = useRef(null);
  const [pan] = useState(() => {
    const at = (x, y) => {
      const size = live.current.cell;
      const c = Math.floor(x / size);
      const r = Math.floor(y / size);
      return size && c >= 0 && c < COLS && r >= 0 && r < ROWS ? r * COLS + c : null;
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => (start.current = { x: e.nativeEvent.locationX, y: e.nativeEvent.locationY }),
      onPanResponderRelease: (_, g) => {
        const from = at(start.current.x, start.current.y);
        const to = at(start.current.x + g.dx, start.current.y + g.dy);
        if (from !== null && to !== null) live.current.release(from, to);
      },
    });
  });
  live.current.release = release;

  if (delivering !== null)
    return (
      <SafeAreaView style={s.screen} edges={['bottom']}>
        <Button tonal small label={t('Vazgeç', 'Cancel')} onPress={() => setDelivering(null)} />
        <DropView
          onDone={(care) => {
            const coins = game.complete(delivering, care);
            setDelivering(null);
            setFlash(`+${coins} 🪙  +8 ⚡`);
            play('win');
            save();
          }}
        />
      </SafeAreaView>
    );

  const cost = RENOVATION[d.renovation];
  return (
    <SafeAreaView style={[s.screen, { backgroundColor: theme.counterDark }]} edges={['bottom']}>
      <View style={styles.top}>
        <ShopWall coffee />
        <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 34 }]}>
          <Pill icon={<Bolt size={30} />}>{d.energy}</Pill>
          <Pill icon={<Coin size={30} />}>{d.coins}</Pill>
          <Text style={styles.flash}>{flash}</Text>
          <Pressable accessibilityRole="button" onPress={() => setHelp(true)} style={styles.round}>
            <Text style={styles.roundText}>?</Text>
          </Pressable>
        </View>
        <View style={[s.row, { paddingHorizontal: 6, alignItems: 'stretch', marginVertical: 6 }]}>
          {d.orders.map((o, i) => (
            <View key={i} style={[styles.order, game.canDeliver(i) && styles.ready]}>
              <View style={s.row}>
                <Person kind={(d.delivered + i) % NEIGHBOURS.length} size={46} />
                <Food id={o} size={44} badge={false} />
              </View>
              <Text style={styles.name}>{NEIGHBOURS[(d.delivered + i) % NEIGHBOURS.length]}</Text>
              <Text style={styles.small}>{foodName(o, t)}</Text>
              {game.canDeliver(i) ? (
                <Button small testID={`send${i}`} label={t('Yolla', 'Send')} onPress={() => setDelivering(i)} />
              ) : (
                <View style={s.row}>
                  <Text style={styles.small}>2×</Text>
                  <Food id={item(chainOf(o), tierOf(o) - 1)} size={22} badge={false} />
                  <Coin size={14} />
                  <Text style={styles.small}>{reward(o)}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      </View>
      <View style={styles.reno}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{t('Apartman', 'Building')} {d.renovation}/{RENOVATION.length}</Text>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${(d.renovation / RENOVATION.length) * 100}%` }]} />
          </View>
        </View>
        <Button small tonal icon={cost ? <Coin size={18} /> : null} label={cost ? String(cost) : '✓'} disabled={!cost || d.coins < cost} onPress={() => { game.renovate(); play('coin'); save(); }} />
      </View>
      <View style={styles.table} onLayout={(e) => setCell(Math.floor(Math.min((e.nativeEvent.layout.width - 16) / COLS, (e.nativeEvent.layout.height - 12) / ROWS)))}>
        <Wood />
        <View style={styles.frame}>
          <View testID="board" style={{ width: cell * COLS, height: cell * ROWS, flexDirection: 'row', flexWrap: 'wrap', userSelect: 'none' }} {...pan.panHandlers}>
            {d.board.map((id, i) => (
              <View key={i} testID={`cell${i}`} pointerEvents="none" style={{ width: cell, height: cell, padding: 1.5 }}>
                <View style={[styles.cell, { backgroundColor: (i + Math.floor(i / COLS)) % 2 ? '#f7deb4' : '#ffeaca' }, selected === i && styles.selected]}>
                  {id && <Food id={id} size={cell * 0.88} />}
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
      {selected !== null && d.board[selected] && (
        <Button small tonal label={t(`Sat: ${foodName(d.board[selected], t)}`, `Sell: ${foodName(d.board[selected], t)}`)} onPress={() => { game.sell(selected); setSelected(null); play('coin'); save(); }} />
      )}
      <View style={[s.row, { padding: 6 }]}>
        {[['bread', 'Tahıl', 'Grain'], ['veg', 'Sebze', 'Veg'], ['sweet', 'Tatlı', 'Sweet']].map(([chain, tr, en]) => (
          <Button key={chain} testID={`spawn_${chain}`} style={{ flex: 1 }} icon={<Food id={`${chain}:1`} size={34} badge={false} />} label={t(tr, en)} onPress={() => { play(game.spawn(chain) ? 'tap' : 'bad'); save(); }} />
        ))}
      </View>
      {help && (
        <Overlay title={t('Nasıl oynanır?', 'How to play')}>
          <T>{t('1. Kilerden malzeme al.\n2. Aynıları sürükleyip birleştir.\n3. Komşu siparişini hazırla.\n4. Sepetle balkondan indir.', "1. Take items from the pantry.\n2. Drag equal items to merge.\n3. Make a neighbour's order.\n4. Lower it in the basket.")}</T>
          <Button testID="start" label={t('Başla', 'Start')} onPress={() => { setHelp(false); d.tutorial = true; save(); }} />
        </Overlay>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  top: { overflow: 'hidden' },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff4df', borderBottomWidth: 3, borderColor: '#d9b98a', alignItems: 'center', justifyContent: 'center' },
  roundText: { fontFamily: F.bold, color: INK, fontSize: 17 },
  flash: { fontFamily: F.bold, color: '#fff', fontSize: 16, textShadowColor: '#000a', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } },
  order: { flex: 1, alignItems: 'center', backgroundColor: '#fff6e6', borderRadius: 16, borderWidth: 2, borderBottomWidth: 5, borderColor: '#d9b98a', paddingVertical: 4 },
  ready: { borderColor: '#4fae2c', backgroundColor: '#f0ffe4' },
  name: { fontFamily: F.bold, color: INK, fontSize: 13 },
  small: { fontFamily: F.regular, color: INK, fontSize: 12 },
  reno: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff6e6', paddingHorizontal: 12, paddingVertical: 4 },
  bar: { height: 12, borderRadius: 6, backgroundColor: '#e4cfa9', padding: 2 },
  barFill: { height: '100%', borderRadius: 4, backgroundColor: '#5fbf3a' },
  table: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  frame: { backgroundColor: '#8a5626', borderRadius: 14, padding: 5 },
  cell: { flex: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  selected: { borderWidth: 3, borderColor: '#2f9e1a' },
});
