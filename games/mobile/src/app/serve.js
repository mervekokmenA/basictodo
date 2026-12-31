import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { levelSpec, ServeEngine } from '../domain/engine';
import { Coin, Drink, Icon, Person, Star } from '../ui/art';
import { play } from '../services/audio';
import { Button, Overlay, Pill, s, T } from '../ui/kit';
import { Machine, Props, ShopWall, Wood } from '../ui/scenes';
import { GAME } from '../config/env';
import { useGame } from '../state/game';
import { F, INK, theme } from '../ui/theme';

export default function Serve() {
  const params = useLocalSearchParams();
  const endless = params.endless === '1';
  const level = Math.max(1, Math.min(999, parseInt(params.level, 10) || 1));
  // A new key gives every round a fresh engine.
  const [round, setRound] = useState(0);
  return <Round key={`${level}-${endless}-${round}`} level={level} endless={endless} again={() => setRound((r) => r + 1)} />;
}

function Round({ level, endless, again }) {
  const { data: d, save, t } = useGame();
  const coffee = GAME === 'coffee';
  const [game] = useState(() => new ServeEngine(levelSpec(level, endless), { iced: coffee, relaxed: d.relaxed, upgrades: d.upgrades }));
  const [help, setHelp] = useState(!d.tutorial);
  const [paused, setPaused] = useState(false);
  const [flash, setFlash] = useState(null);
  const [, setFrame] = useState(0);
  const done = useRef(false);
  const render = () => setFrame((f) => f + 1);
  const spec = game.spec;

  function finish() {
    if (done.current) return;
    done.current = true;
    d.coins += game.coins;
    d.served += game.served;
    if (endless) d.endless = Math.max(d.endless, game.served);
    else if (game.stars > 0) {
      d.stars[level] = Math.max(d.stars[level] || 0, game.stars);
      d.level = Math.max(d.level, level + 1);
    }
    play(endless || game.stars ? 'win' : 'bad');
    save();
  }

  useEffect(() => {
    if (help || paused) return undefined;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      game.tick((now - last) / 1000);
      last = now;
      if (game.over) {
        clearInterval(timer);
        finish();
      }
      render();
    }, 100);
    return () => clearInterval(timer);
  }, [help, paused]);

  useEffect(() => {
    const app = AppState.addEventListener('change', (state) => state !== 'active' && setPaused(true));
    // Android back pauses instead of throwing the round away.
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (done.current) return false;
      setPaused(true);
      return true;
    });
    return () => {
      app.remove();
      back.remove();
    };
  }, []);

  useEffect(() => {
    if (!flash) return undefined;
    const timer = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(timer);
  }, [flash]);

  const act = (ok, sound = 'pour') => {
    if (paused || game.over) return;
    play(ok ? sound : 'bad');
    render();
  };
  const strength = (n) => (coffee ? [t('Tek', 'Single'), t('Duble', 'Double'), 'Triple'] : [t('Açık', 'Light'), t('Normal', 'Medium'), t('Koyu', 'Strong')])[n - 1];
  const serve = (c) => {
    const before = game.coins;
    const result = game.serve(c);
    const text = result === 'ok' ? (game.coins > before ? `+${game.coins - before} 🪙` : '👍') : result === 'wrong' ? t('Bu onun değil!', 'Not their order!') : t('Önce tepsiye koy.', 'Put a drink on the tray.');
    setFlash({ text });
    act(result === 'ok', 'coin');
  };
  const won = game.stars > 0;
  const station = (id, icon, label, onPress, disabled, badge) => (
    <Pressable key={id} testID={id} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.station, pressed && styles.pressed, disabled && { opacity: 0.55 }]}>
      <Icon name={icon} size={42} />
      <Text style={styles.stationText} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
      {badge !== undefined && <Text style={styles.badge}>{badge}</Text>}
    </Pressable>
  );

  return (
    <SafeAreaView style={[s.screen, { backgroundColor: theme.counterDark }]}>
      <View style={styles.hud}>
        <Pressable testID="pause" accessibilityRole="button" onPress={() => setPaused(true)} style={styles.round}>
          <Text style={styles.roundText}>II</Text>
        </Pressable>
        {endless ? (
          <Pill icon={<Coin size={30} />}>{t(`Servis ${game.served}  ✖ ${game.lost}/3`, `Served ${game.served}  ✖ ${game.lost}/3`)}</Pill>
        ) : (
          <>
            <Pill icon={<Text style={{ fontSize: 24 }}>⏰</Text>}>{Math.max(0, Math.ceil(game.timeLeft))}</Pill>
            <View style={{ flex: 1 }}>
              <Pill icon={<Coin size={30} />}>{`${game.coins}/${spec.goal}`}</Pill>
              <View style={styles.goal}>
                <View style={[styles.goalFill, { width: `${Math.min(100, (game.coins / spec.goal) * 100)}%` }]} />
              </View>
            </View>
          </>
        )}
        {game.combo > 1 && <Text style={styles.combo}>x{game.combo}🔥</Text>}
        <Pressable accessibilityRole="button" onPress={() => setHelp(true)} style={styles.round}>
          <Text style={styles.roundText}>?</Text>
        </Pressable>
      </View>

      <View style={styles.wall}>
        <ShopWall coffee={coffee} />
        <View style={styles.queue}>
          {Array.from({ length: spec.seats }, (_, seat) => {
            const c = game.customers.find((x) => x.seat === seat);
            if (!c) return <View key={seat} style={{ flex: 1 }} />;
            const mood = game.relaxed ? 1 : Math.max(0, c.left / c.patience);
            return (
              <Pressable key={seat} testID={`seat${seat}`} accessibilityRole="button" onPress={() => serve(c)} style={styles.seat}>
                <View style={styles.bubble}>
                  <View style={s.row}>{c.order.map((o, i) => <Drink key={i} drink={o} coffee={coffee} size={c.order.length > 1 ? 24 : 32} />)}</View>
                  {c.order.map((o, i) => (
                    <Text key={i} style={styles.order} numberOfLines={1} adjustsFontSizeToFit>{`${strength(o.strength)} ${'●'.repeat(o.strength)}${o.extra ? ` +${o.extra}` : ''}${o.ice ? ' ❄' : ''}`}</Text>
                  ))}
                </View>
                <View style={styles.tail} />
                <Person kind={c.face} mood={mood} size={spec.seats > 3 ? 78 : 96} />
                {c.credit && <Text style={styles.tab}>{t('Veresiye', 'Tab')}</Text>}
                {!game.relaxed && (
                  <View style={styles.patience}>
                    <View style={{ height: '100%', width: `${mood * 100}%`, borderRadius: 4, backgroundColor: mood > 0.5 ? '#5fce3f' : mood > 0.25 ? '#ffa51f' : '#f0412e' }} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.counter}>
        <Wood />
        <Text style={styles.flash}>{flash?.text || ''}</Text>
        <View style={styles.bench}>
          <Machine coffee={coffee} />
          <View style={styles.coaster}>
            <Drink drink={game.cup} coffee={coffee} size={70} />
          </View>
          <Props coffee={coffee} />
        </View>
        <Text style={styles.cupLabel}>
          {game.cup.strength ? `${strength(game.cup.strength)}${game.cup.water ? '' : coffee ? t(' · süt ekle', ' · add milk') : t(' · su ekle', ' · add water')}` : t('Boş', 'Empty')}
        </Text>
        <View style={styles.trayRim}>
          <View style={styles.tray}>
            {!game.tray.length && <Text style={styles.trayText}>{t(`Tepsi (${game.traySize})`, `Tray (${game.traySize})`)}</Text>}
            {game.tray.map((drink, i) => (
              <Pressable key={i} testID={`tray${i}`} onPress={() => { game.removeFromTray(i); render(); }}>
                <Drink drink={drink} coffee={coffee} size={36} />
              </Pressable>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.dock}>
        <View style={s.row}>
          {station('shot', coffee ? 'espresso' : 'teapot', coffee ? 'Shot' : t('Dem', 'Brew'), () => act(game.addShot()), false, game.pot)}
          {station('water', coffee ? 'milk' : 'water', coffee ? t('Süt', 'Milk') : t('Su', 'Water'), () => act(game.addWater()))}
          {spec.extras && station('extra', coffee ? 'syrup' : 'sugar', coffee ? t('Şurup', 'Syrup') : t('Şeker', 'Sugar'), () => act(game.addExtra(), 'tap'))}
          {coffee && spec.ice && station('ice', 'ice', t('Buz', 'Ice'), () => act(game.toggleIce(), 'tap'))}
        </View>
        <View style={s.row}>
          {station('brew', 'flame', game.brewing > 0 ? t('Demleniyor', 'Brewing') : t('Demle', 'Refill'), () => act(game.brew(), 'tap'), game.brewing > 0, game.brewing > 0 ? Math.ceil(game.brewing) : undefined)}
          {station('bin', 'trash', t('Dök', 'Bin'), () => act(game.trash(), 'tap'))}
          {station('totray', 'tray', t('Tepsiye', 'To tray'), () => act(game.toTray(), 'tap'))}
        </View>
      </View>

      {help && (
        <Overlay title={t('Nasıl oynanır?', 'How to play')}>
          <T>
            {coffee
              ? t('1. Shot: 1, 2 veya 3 kez.\n2. Süt ekle.\n3. Tepsiye koy.\n4. Müşteriye dokun.\nShot bitince: Demle.', '1. Tap Shot 1-3 times.\n2. Add milk.\n3. Put on tray.\n4. Tap the customer.\nOut of shots? Refill.')
              : t('1. Dem: açık 1, normal 2, koyu 3.\n2. Su ekle.\n3. Tepsiye koy.\n4. Müşteriye dokun.\nDem bitince: Demle.', '1. Brew: light 1, medium 2, strong 3.\n2. Add water.\n3. Put on tray.\n4. Tap the customer.\nPot empty? Refill.')}
          </T>
          <Button testID="start" label={t('Başla', 'Start')} onPress={() => { setHelp(false); d.tutorial = true; save(); }} />
        </Overlay>
      )}
      {paused && !help && !done.current && (
        <Overlay title={t('Duraklatıldı', 'Paused')}>
          <Button label={t('Devam', 'Resume')} onPress={() => setPaused(false)} />
          <Button tonal label={t('Çık', 'Quit')} onPress={() => router.back()} />
        </Overlay>
      )}
      {done.current && (
        <Overlay title={endless ? t('Kapanış!', 'Closing time!') : won ? t('Harika!', 'Great!') : game.coins >= spec.goal * 0.6 ? t('Az kaldı!', 'So close!') : t('Tekrar dene!', 'Try again!')}>
          {!endless && (
            <View style={s.row} accessibilityLabel={`stars ${game.stars}`}>
              {[1, 2, 3].map((n) => <Star key={n} size={n === 2 ? 74 : 58} on={game.stars >= n} />)}
            </View>
          )}
          <Person kind={1} mood={won || endless ? 1 : 0.35} size={90} />
          <T>{t(`${game.served} sipariş`, `${game.served} orders`)}</T>
          <Pill icon={<Coin size={32} />}>{`+${game.coins}`}</Pill>
          <Button style={{ alignSelf: 'stretch' }} label={won && !endless ? t('Sonraki', 'Next') : t('Tekrar', 'Again')} onPress={() => (won && !endless ? router.replace(`/serve?level=${level + 1}`) : again())} />
          <Button tonal style={{ alignSelf: 'stretch' }} label={t('Menü', 'Menu')} onPress={() => router.back()} />
        </Overlay>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  hud: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 6, backgroundColor: theme.dark },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#fff4df', borderBottomWidth: 3, borderColor: '#d9b98a', alignItems: 'center', justifyContent: 'center' },
  roundText: { fontFamily: F.bold, color: INK, fontSize: 17 },
  goal: { height: 6, marginLeft: 12, marginTop: 2, borderRadius: 3, backgroundColor: '#0005' },
  goalFill: { height: '100%', borderRadius: 3, backgroundColor: '#ffd21f' },
  combo: { fontFamily: F.bold, color: '#ffe27a', fontSize: 18 },
  wall: { height: 224, justifyContent: 'flex-end' },
  queue: { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 4, gap: 4 },
  seat: { flex: 1, alignItems: 'center' },
  bubble: { alignSelf: 'stretch', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, borderWidth: 2, borderColor: '#e8cfa8', padding: 3 },
  tail: { width: 12, height: 12, marginTop: -7, backgroundColor: '#fff', borderRightWidth: 2, borderBottomWidth: 2, borderColor: '#e8cfa8', transform: [{ rotate: '45deg' }] },
  order: { fontFamily: F.bold, color: INK, fontSize: 12 },
  tab: { position: 'absolute', bottom: 12, fontFamily: F.bold, fontSize: 11, color: '#fff', backgroundColor: '#7b5cc4', borderRadius: 8, paddingHorizontal: 6 },
  patience: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: '#3b2414aa', padding: 2, marginBottom: 4 },
  counter: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderTopWidth: 8, borderColor: theme.counterDark },
  flash: { fontFamily: F.bold, fontSize: 22, color: '#fff', minHeight: 28, textShadowColor: '#000a', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  bench: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12 },
  coaster: { backgroundColor: '#fff3', borderRadius: 60, width: 112, height: 112, alignItems: 'center', justifyContent: 'center' },
  cupLabel: { fontFamily: F.bold, color: '#fff', fontSize: 15, backgroundColor: '#3b2414b0', borderRadius: 10, paddingHorizontal: 10, marginVertical: 4, overflow: 'hidden' },
  trayRim: { backgroundColor: '#8d9ba5', borderRadius: 40, padding: 5, paddingBottom: 9 },
  tray: { flexDirection: 'row', gap: 6, backgroundColor: '#dfe7ec', borderRadius: 34, minWidth: 220, minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  trayText: { fontFamily: F.bold, color: '#5f7380' },
  dock: { padding: 6, gap: 6, backgroundColor: theme.counterDark },
  station: { flex: 1, alignItems: 'center', backgroundColor: '#fff4df', borderRadius: 16, borderBottomWidth: 5, borderColor: '#d9b98a', paddingVertical: 3 },
  pressed: { borderBottomWidth: 2, marginTop: 3 },
  stationText: { fontFamily: F.bold, color: INK, fontSize: 13 },
  badge: { position: 'absolute', top: -4, right: -2, minWidth: 22, textAlign: 'center', fontFamily: F.bold, fontSize: 12, color: '#fff', backgroundColor: theme.main, borderRadius: 11, borderWidth: 2, borderColor: '#fff', paddingHorizontal: 3, overflow: 'hidden' },
});
