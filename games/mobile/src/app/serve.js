import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { levelSpec, ServeEngine } from '../logic/engine';
import { Drink, Face } from '../ui/art';
import { play } from '../ui/audio';
import { Button, Overlay, s } from '../ui/kit';
import { GAME, useGame } from '../ui/state';

export default function Serve() {
  const params = useLocalSearchParams();
  const endless = params.endless === '1';
  const level = Math.max(1, Math.min(999, parseInt(params.level, 10) || 1));
  // A new key gives every round a fresh engine.
  const [round, setRound] = useState(0);
  return <Round key={`${level}-${endless}-${round}`} level={level} endless={endless} again={() => setRound((r) => r + 1)} />;
}

function Round({ level, endless, again }) {
  const { data: d, save, t, accent } = useGame();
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
  const station = (id, label, onPress, disabled) => <Button key={id} testID={id} tonal style={{ flex: 1, minHeight: 60 }} label={label} onPress={onPress} disabled={disabled} />;

  return (
    <SafeAreaView style={s.screen}>
      <View style={[s.row, { paddingHorizontal: 8 }]}>
        <Button testID="pause" small tonal label="⏸" onPress={() => setPaused(true)} />
        <Text style={{ flex: 1, fontSize: 17, fontWeight: '700' }}>
          {endless ? t(`Servis ${game.served}  ✖ ${game.lost}/3`, `Served ${game.served}  ✖ ${game.lost}/3`) : `⏱ ${Math.max(0, Math.ceil(game.timeLeft))}   🪙 ${game.coins}/${spec.goal}`}
        </Text>
        {game.combo > 1 && <Text>x{game.combo} 🔥</Text>}
        <Button small tonal label="?" onPress={() => setHelp(true)} />
      </View>
      <View style={{ flexDirection: 'row', height: 190, padding: 4, gap: 4 }}>
        {Array.from({ length: spec.seats }, (_, seat) => {
          const c = game.customers.find((x) => x.seat === seat);
          if (!c) return <View key={seat} style={{ flex: 1 }} />;
          const mood = game.relaxed ? 1 : Math.max(0, c.left / c.patience);
          return (
            <Pressable key={seat} testID={`seat${seat}`} accessibilityRole="button" onPress={() => serve(c)} style={{ flex: 1, alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 4 }}>
              <View style={s.row}>{c.order.map((o, i) => <Drink key={i} drink={o} coffee={coffee} size={28} />)}</View>
              {c.order.map((o, i) => (
                <Text key={i} style={{ fontSize: 11 }} numberOfLines={1}>{`${strength(o.strength)} ${'●'.repeat(o.strength)}${o.extra ? ` +${o.extra}` : ''}${o.ice ? ' ❄' : ''}`}</Text>
              ))}
              <Face kind={c.face} mood={mood} />
              {c.credit && <Text style={{ fontSize: 10 }}>{t('Veresiye', 'Tab')}</Text>}
              {!game.relaxed && <View style={{ height: 5, alignSelf: 'flex-start', width: `${mood * 100}%`, backgroundColor: mood > 0.5 ? '#43a047' : mood > 0.25 ? '#fb8c00' : '#e53935' }} />}
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: `${accent}18`, overflow: 'hidden' }}>
        <Text style={{ fontSize: 18, fontWeight: '700', minHeight: 26 }}>{flash?.text || ''}</Text>
        <Drink drink={game.cup} coffee={coffee} size={64} />
        <Text>
          {game.cup.strength ? `${strength(game.cup.strength)}${game.cup.water ? '' : coffee ? t(' · süt ekle', ' · add milk') : t(' · su ekle', ' · add water')}` : t('Boş', 'Empty')}
        </Text>
        <View style={[s.row, { backgroundColor: '#b0bec5', borderRadius: 30, minWidth: 200, minHeight: 58, justifyContent: 'center', paddingHorizontal: 10 }]}>
          {!game.tray.length && <Text>{t(`Tepsi (${game.traySize})`, `Tray (${game.traySize})`)}</Text>}
          {game.tray.map((drink, i) => (
            <Pressable key={i} testID={`tray${i}`} onPress={() => { game.removeFromTray(i); render(); }}>
              <Drink drink={drink} coffee={coffee} size={34} />
            </Pressable>
          ))}
        </View>
      </View>
      <View style={[s.row, { padding: 4 }]}>
        {station('shot', coffee ? `☕ Shot ${game.pot}` : t(`🫖 Dem ${game.pot}`, `🫖 Brew ${game.pot}`), () => act(game.addShot()))}
        {station('water', coffee ? t('🥛 Süt', '🥛 Milk') : t('💧 Su', '💧 Water'), () => act(game.addWater()))}
        {spec.extras && station('extra', coffee ? t('🍯 Şurup', '🍯 Syrup') : t('🧊 Şeker', '🧊 Sugar'), () => act(game.addExtra(), 'tap'))}
        {coffee && spec.ice && station('ice', t('❄️ Buz', '❄️ Ice'), () => act(game.toggleIce(), 'tap'))}
      </View>
      <View style={[s.row, { padding: 4 }]}>
        {station('brew', game.brewing > 0 ? t(`🔥 Demleniyor ${Math.ceil(game.brewing)}`, `🔥 Brewing ${Math.ceil(game.brewing)}`) : t('🔥 Demle', '🔥 Refill'), () => act(game.brew(), 'tap'), game.brewing > 0)}
        {station('bin', t('🗑️ Dök', '🗑️ Bin'), () => act(game.trash(), 'tap'))}
        {station('totray', t('⬆️ Tepsiye', '⬆️ To tray'), () => act(game.toTray(), 'tap'))}
      </View>

      {help && (
        <Overlay>
          <Text style={s.h2}>{t('Nasıl oynanır?', 'How to play')}</Text>
          <Text>
            {coffee
              ? t('1. Shot: 1, 2 veya 3 kez.\n2. Süt ekle.\n3. Tepsiye koy.\n4. Müşteriye dokun.\nShot bitince: Demle.', '1. Tap Shot 1-3 times.\n2. Add milk.\n3. Put on tray.\n4. Tap the customer.\nOut of shots? Refill.')
              : t('1. Dem: açık 1, normal 2, koyu 3.\n2. Su ekle.\n3. Tepsiye koy.\n4. Müşteriye dokun.\nDem bitince: Demle.', '1. Brew: light 1, medium 2, strong 3.\n2. Add water.\n3. Put on tray.\n4. Tap the customer.\nPot empty? Refill.')}
          </Text>
          <Button testID="start" label={t('Başla', 'Start')} onPress={() => { setHelp(false); d.tutorial = true; save(); }} />
        </Overlay>
      )}
      {paused && !help && !done.current && (
        <Overlay>
          <Text style={s.h2}>{t('Duraklatıldı', 'Paused')}</Text>
          <Button label={t('Devam', 'Resume')} onPress={() => setPaused(false)} />
          <Button tonal label={t('Çık', 'Quit')} onPress={() => router.back()} />
        </Overlay>
      )}
      {done.current && (
        <Overlay>
          <Text style={s.h1}>
            {endless ? t('Kapanış!', 'Closing time!') : won ? t('Harika!', 'Great!') : game.coins >= spec.goal * 0.6 ? t('Az kaldı!', 'So close!') : t('Tekrar dene!', 'Try again!')}
          </Text>
          {!endless && <Text style={{ fontSize: 40, color: '#ffa000' }}>{'★'.repeat(game.stars) + '☆'.repeat(3 - game.stars)}</Text>}
          <Text>{t(`${game.served} sipariş · +${game.coins} 🪙`, `${game.served} orders · +${game.coins} 🪙`)}</Text>
          <Button label={won && !endless ? t('Sonraki', 'Next') : t('Tekrar', 'Again')} onPress={() => (won && !endless ? router.replace(`/serve?level=${level + 1}`) : again())} />
          <Button tonal label={t('Menü', 'Menu')} onPress={() => router.back()} />
        </Overlay>
      )}
    </SafeAreaView>
  );
}
