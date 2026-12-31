import 'dart:math';

import 'package:material_ui/material_ui.dart';
import 'package:flutter/scheduler.dart';

import '../art.dart';
import '../core/app_state.dart';
import '../core/audio.dart';
import '../core/l10n.dart';
import 'engine.dart';

class ServeScreen extends StatefulWidget {
  const ServeScreen(this.state, this.spec, {super.key});
  final AppState state;
  final LevelSpec spec;
  @override
  State<ServeScreen> createState() => _ServeScreenState();
}

class _ServeScreenState extends State<ServeScreen>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  late final ServeEngine game;
  late final Ticker _ticker;
  Duration _last = Duration.zero;
  bool paused = false, finished = false, help = false;
  int reward = 0;
  String flash = '';
  double flashLeft = 0;

  AppState get app => widget.state;
  bool get coffee => app.game == GameId.coffee;

  @override
  void initState() {
    super.initState();
    game = ServeEngine(
      widget.spec,
      iced: coffee,
      relaxed: app.data.relaxed,
      upgrades: app.data.upgrades,
    );
    help = !app.data.tutorialSeen;
    WidgetsBinding.instance.addObserver(this);
    _ticker = createTicker(_tick)..start();
  }

  void _tick(Duration now) {
    final dt = (now - _last).inMicroseconds / 1e6;
    _last = now;
    if (paused || help || finished) return;
    setState(() {
      game.tick(dt);
      if (flashLeft > 0) flashLeft -= dt;
      if (game.over) _finish();
    });
  }

  void _finish() {
    if (finished) return;
    finished = true;
    final d = app.data, n = widget.spec.number;
    reward = game.coins;
    d.coins += reward;
    d.served += game.served;
    if (widget.spec.endless) {
      d.bestEndless = max(d.bestEndless, game.served);
    } else if (game.stars > 0) {
      d.stars[n] = max(d.stars[n] ?? 0, game.stars);
      d.level = max(d.level, n + 1);
    }
    Audio.play(game.stars > 0 || widget.spec.endless ? Sfx.win : Sfx.bad);
    app.save();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s != AppLifecycleState.resumed && !finished)
      setState(() => paused = true);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _ticker.dispose();
    super.dispose();
  }

  void _do(bool ok, [Sfx sfx = Sfx.pour]) {
    if (paused || finished) return;
    setState(() {});
    Audio.play(ok ? sfx : Sfx.bad);
  }

  Widget _station(String label, String icon, VoidCallback? onTap, {Key? key}) =>
      Expanded(
        child: Padding(
          padding: const EdgeInsets.all(3),
          child: FilledButton.tonal(
            key: key,
            style: FilledButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 10),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            onPressed: onTap,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(icon, style: const TextStyle(fontSize: 24)),
                FittedBox(child: Text(label)),
              ],
            ),
          ),
        ),
      );

  Widget _customer(int seat) {
    final c = game.customers.where((c) => c.seat == seat).firstOrNull;
    if (c == null) return const Expanded(child: SizedBox());
    return Expanded(
      child: GestureDetector(
        key: Key('seat$seat'),
        behavior: HitTestBehavior.opaque,
        onTap: () {
          final before = game.coins;
          final r = game.serve(c);
          flash = switch (r) {
            Serve.ok =>
              game.coins > before ? '+${game.coins - before} 🪙' : '👍',
            Serve.wrong => t('Bu onun değil!', 'Not their order!'),
            Serve.nothing => t('Önce tepsiye koy.', 'Put a drink on the tray.'),
          };
          flashLeft = 1.4;
          _do(r == Serve.ok, Sfx.coin);
        },
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Wrap(
                  children: [
                    for (final d in c.order) DrinkArt(d, coffee, size: 30),
                  ],
                ),
                Text(
                  c.order
                      .map(
                        (d) =>
                            '${_strength(d.strength)} ${'●' * d.strength}${d.extra > 0 ? ' +${d.extra}' : ''}${d.ice ? ' ❄' : ''}',
                      )
                      .join('\n'),
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 11),
                ),
                Face(c.face, game.relaxed ? 1 : c.mood, size: 46),
                if (c.credit)
                  Text(
                    t('Veresiye', 'Tab'),
                    style: const TextStyle(fontSize: 11),
                  ),
                const SizedBox(height: 4),
                if (!game.relaxed)
                  LinearProgressIndicator(
                    value: c.mood,
                    color: c.mood > .5
                        ? Colors.green
                        : (c.mood > .25 ? Colors.orange : Colors.red),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _strength(int s) => coffee
      ? [t('Tek', 'Single'), t('Duble', 'Double'), t('Triple', 'Triple')][s - 1]
      : [t('Açık', 'Light'), t('Normal', 'Medium'), t('Koyu', 'Strong')][s - 1];

  Widget _overlay(List<Widget> children) => Positioned.fill(
    child: ColoredBox(
      color: Colors.black54,
      child: Center(
        child: Card(
          margin: const EdgeInsets.all(24),
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(mainAxisSize: MainAxisSize.min, children: children),
          ),
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context) {
    final spec = widget.spec;
    final won = game.stars > 0;
    return Scaffold(
      body: SafeArea(
        child: Stack(
          children: [
            Column(
              children: [
                Row(
                  children: [
                    IconButton(
                      key: const Key('pause'),
                      icon: const Icon(Icons.pause),
                      onPressed: () => setState(() => paused = true),
                    ),
                    Expanded(
                      child: Text(
                        spec.endless
                            ? t(
                                'Servis ${game.served}  ✖ ${game.lost}/3',
                                'Served ${game.served}  ✖ ${game.lost}/3',
                              )
                            : '⏱ ${game.timeLeft.ceil().clamp(0, 999)}   🪙 ${game.coins}/${spec.goal}',
                        style: const TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    if (game.combo > 1) Text('x${game.combo} 🔥  '),
                    IconButton(
                      icon: const Icon(Icons.help_outline),
                      onPressed: () => setState(() => help = true),
                    ),
                  ],
                ),
                SizedBox(
                  height: 210,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      for (var i = 0; i < spec.seats; i++) _customer(i),
                    ],
                  ),
                ),
                Expanded(
                  child: Container(
                    width: double.infinity,
                    color: Theme.of(context).colorScheme.primaryContainer
                        .withValues(alpha: .4),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Column(
                        children: [
                          Text(t('Bardak', 'Cup')),
                          DrinkArt(game.cup, coffee, size: 76),
                          Text(
                            game.cup.strength == 0
                                ? t('Boş', 'Empty')
                                : '${_strength(game.cup.strength)}${game.cup.water ? '' : (coffee ? t(' · süt ekle', ' · add milk') : t(' · su ekle', ' · add water'))}',
                          ),
                          const SizedBox(height: 8),
                          Container(
                            constraints: const BoxConstraints(
                              minWidth: 220,
                              minHeight: 66,
                            ),
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: const Color(0xFFB0BEC5),
                              borderRadius: BorderRadius.circular(40),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                if (game.tray.isEmpty)
                                  Text(
                                    t(
                                      'Tepsi (${game.traySize})',
                                      'Tray (${game.traySize})',
                                    ),
                                  ),
                                for (var i = 0; i < game.tray.length; i++)
                                  GestureDetector(
                                    onTap: () =>
                                        setState(() => game.removeFromTray(i)),
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 4,
                                      ),
                                      child: DrinkArt(
                                        game.tray[i],
                                        coffee,
                                        size: 40,
                                      ),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                Row(
                  children: [
                    _station(
                      coffee
                          ? t('Shot ${game.pot}', 'Shot ${game.pot}')
                          : t('Dem ${game.pot}', 'Brew ${game.pot}'),
                      coffee ? '☕' : '🫖',
                      () => _do(game.addShot()),
                      key: const Key('shot'),
                    ),
                    _station(
                      coffee ? t('Süt', 'Milk') : t('Su', 'Water'),
                      coffee ? '🥛' : '💧',
                      () => _do(game.addWater()),
                      key: const Key('water'),
                    ),
                    if (spec.extras)
                      _station(
                        coffee ? t('Şurup', 'Syrup') : t('Şeker', 'Sugar'),
                        coffee ? '🍯' : '🧊',
                        () => _do(game.addExtra(), Sfx.tap),
                        key: const Key('extra'),
                      ),
                    if (coffee && spec.ice)
                      _station(
                        t('Buz', 'Ice'),
                        '❄️',
                        () => _do(game.toggleIce(), Sfx.tap),
                        key: const Key('ice'),
                      ),
                  ],
                ),
                Row(
                  children: [
                    _station(
                      game.brewing > 0
                          ? t(
                              'Demleniyor ${game.brewing.ceil()}',
                              'Brewing ${game.brewing.ceil()}',
                            )
                          : t('Demle', 'Refill'),
                      '🔥',
                      game.brewing > 0 ? null : () => _do(game.brew(), Sfx.tap),
                      key: const Key('brew'),
                    ),
                    _station(t('Dök', 'Bin'), '🗑️', () {
                      game.trash();
                      _do(true, Sfx.tap);
                    }),
                    _station(
                      t('Tepsiye', 'To tray'),
                      '⬆️',
                      () => _do(game.toTray(), Sfx.tap),
                      key: const Key('totray'),
                    ),
                  ],
                ),
              ],
            ),
            if (flashLeft > 0)
              Positioned(
                top: 262,
                left: 0,
                right: 0,
                child: IgnorePointer(
                  child: Center(
                    child: Text(
                      flash,
                      style: const TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
              ),
            if (help)
              _overlay([
                Text(
                  t('Nasıl oynanır?', 'How to play'),
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 10),
                Text(
                  coffee
                      ? t(
                          '1. Shot: 1, 2 veya 3 kez.\n2. Süt ekle.\n3. Tepsiye koy.\n4. Müşteriye dokun.\nShot bitince: Demle.',
                          '1. Tap Shot 1-3 times.\n2. Add milk.\n3. Put on tray.\n4. Tap the customer.\nOut of shots? Refill.',
                        )
                      : t(
                          '1. Dem: açık 1, normal 2, koyu 3.\n2. Su ekle.\n3. Tepsiye koy.\n4. Müşteriye dokun.\nDem bitince: Demle.',
                          '1. Brew: light 1, medium 2, strong 3.\n2. Add water.\n3. Put on tray.\n4. Tap the customer.\nPot empty? Refill.',
                        ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  key: const Key('start'),
                  onPressed: () => setState(() {
                    help = false;
                    app.data.tutorialSeen = true;
                    app.save();
                  }),
                  child: Text(t('Başla', 'Start')),
                ),
              ]),
            if (paused && !finished && !help)
              _overlay([
                Text(
                  t('Duraklatıldı', 'Paused'),
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () => setState(() => paused = false),
                  child: Text(t('Devam', 'Resume')),
                ),
                TextButton(
                  onPressed: () => Navigator.pop(context),
                  child: Text(t('Çık', 'Quit')),
                ),
              ]),
            if (finished)
              _overlay([
                Text(
                  spec.endless
                      ? t('Kapanış!', 'Closing time!')
                      : won
                      ? t('Harika!', 'Great!')
                      : game.coins >= spec.goal * .6
                      ? t('Az kaldı!', 'So close!')
                      : t('Tekrar dene!', 'Try again!'),
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
                if (!spec.endless)
                  Text(
                    '${'★' * game.stars}${'☆' * (3 - game.stars)}',
                    style: const TextStyle(fontSize: 40, color: Colors.amber),
                  ),
                Text(
                  t(
                    '${game.served} sipariş · +$reward 🪙',
                    '${game.served} orders · +$reward 🪙',
                  ),
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () => Navigator.pushReplacement(
                    context,
                    MaterialPageRoute<void>(
                      builder: (_) => ServeScreen(
                        app,
                        spec.endless || !won
                            ? spec
                            : LevelSpec(spec.number + 1),
                      ),
                    ),
                  ),
                  child: Text(
                    won && !spec.endless
                        ? t('Sonraki', 'Next')
                        : t('Tekrar', 'Again'),
                  ),
                ),
                TextButton(
                  onPressed: () => Navigator.pop(context),
                  child: Text(t('Menü', 'Menu')),
                ),
              ]),
          ],
        ),
      ),
    );
  }
}
