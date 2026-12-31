import { useEffect, useRef, useState } from 'react';
import { BackHandler, PanResponder, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { chainOf, COLS, item, MergeGame, RENOVATION, reward, ROWS, tierOf } from '../logic/merge';
import { Food, foodName } from '../ui/art';
import { play } from '../ui/audio';
import { DropView } from '../ui/DropView';
import { Button, Overlay, s } from '../ui/kit';
import { useGame } from '../ui/state';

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
    <SafeAreaView style={s.screen} edges={['bottom']}>
      <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 4 }]}>
        <Text style={{ fontSize: 18 }}>⚡{d.energy}  🪙{d.coins}</Text>
        <Text style={{ fontWeight: '700' }}>{flash}</Text>
        <Button small tonal label="?" onPress={() => setHelp(true)} />
      </View>
      <View style={[s.row, { paddingHorizontal: 6, alignItems: 'stretch' }]}>
        {d.orders.map((o, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 4 }}>
            <Text style={{ fontSize: 11 }}>{NEIGHBOURS[(d.delivered + i) % NEIGHBOURS.length]}</Text>
            <Food id={o} size={34} />
            <Text style={{ fontSize: 11 }}>{foodName(o, t)}</Text>
            {game.canDeliver(i) ? (
              <Button small testID={`send${i}`} label={t('Yolla', 'Send')} onPress={() => setDelivering(i)} />
            ) : (
              <Text style={{ fontSize: 11 }}>2× {foodName(item(chainOf(o), tierOf(o) - 1), t)} · 🪙{reward(o)}</Text>
            )}
          </View>
        ))}
      </View>
      <View style={[s.item, { marginHorizontal: 6, marginTop: 6, padding: 8 }]}>
        <Text>{t('Apartman', 'Building')} {'🪴'.repeat(d.renovation) || '0'}/{RENOVATION.length}</Text>
        <Button small tonal label={cost ? `🪙 ${cost}` : '✓'} disabled={!cost || d.coins < cost} onPress={() => { game.renovate(); play('coin'); save(); }} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setCell(Math.floor(Math.min(e.nativeEvent.layout.width / COLS, e.nativeEvent.layout.height / ROWS)))}>
        <View testID="board" style={{ width: cell * COLS, height: cell * ROWS, flexDirection: 'row', flexWrap: 'wrap', userSelect: 'none' }} {...pan.panHandlers}>
          {d.board.map((id, i) => (
            <View key={i} testID={`cell${i}`} pointerEvents="none" style={{ width: cell, height: cell, padding: 2 }}>
              <View style={{ flex: 1, borderRadius: 8, backgroundColor: '#efebe9', alignItems: 'center', justifyContent: 'center', borderWidth: selected === i ? 2 : 0 }}>
                {id && <Food id={id} size={cell * 0.8} />}
              </View>
            </View>
          ))}
        </View>
      </View>
      {selected !== null && d.board[selected] && (
        <Button small tonal label={t(`Sat: ${foodName(d.board[selected], t)}`, `Sell: ${foodName(d.board[selected], t)}`)} onPress={() => { game.sell(selected); setSelected(null); play('coin'); save(); }} />
      )}
      <View style={[s.row, { padding: 6 }]}>
        {[['bread', '🌾', 'Tahıl', 'Grain'], ['veg', '🍅', 'Sebze', 'Veg'], ['sweet', '🍬', 'Tatlı', 'Sweet']].map(([chain, icon, tr, en]) => (
          <Button key={chain} testID={`spawn_${chain}`} style={{ flex: 1 }} label={`${icon} ${t(tr, en)}`} onPress={() => { play(game.spawn(chain) ? 'tap' : 'bad'); save(); }} />
        ))}
      </View>
      {help && (
        <Overlay>
          <Text style={s.h2}>{t('Nasıl oynanır?', 'How to play')}</Text>
          <Text>{t('1. Kilerden malzeme al.\n2. Aynıları sürükleyip birleştir.\n3. Komşu siparişini hazırla.\n4. Sepetle balkondan indir.', "1. Take items from the pantry.\n2. Drag equal items to merge.\n3. Make a neighbour's order.\n4. Lower it in the basket.")}</Text>
          <Button testID="start" label={t('Başla', 'Start')} onPress={() => { setHelp(false); d.tutorial = true; save(); }} />
        </Overlay>
      )}
    </SafeAreaView>
  );
}
