import 'package:material_ui/material_ui.dart';

import 'art.dart';
import 'basket/basket_screen.dart';
import 'core/app_state.dart';
import 'core/audio.dart';
import 'core/l10n.dart';
import 'core/store.dart';
import 'serve/engine.dart';
import 'serve/serve_screen.dart';

String title(GameId g) => switch (g) {
  GameId.cay => t('Çay Ocağı', 'Tea Stall'),
  GameId.coffee => t('Kahve Arabası', 'Coffee Cart'),
  GameId.basket => t('Sepet Mutfağı', 'Basket Bistro'),
};

const upgradeInfo = {
  'brew': ('Hızlı demlik', 'Faster brew'),
  'pot': ('Büyük demlik', 'Bigger pot'),
  'tray': ('Büyük tepsi', 'Bigger tray'),
  'seat': ('Rahat tabure', 'Comfy stools'),
  'tip': ('Bahşiş kutusu', 'Tip jar'),
};

int upgradeCost(int level) => 120 * (level + 1) * (level + 1);

void toast(BuildContext c, String text) => ScaffoldMessenger.of(c)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(text)));

class Home extends StatelessWidget {
  const Home(this.state, this.store, {super.key});
  final AppState state;
  final Store store;

  void _go(BuildContext c, Widget page) {
    Audio.play(Sfx.tap);
    Navigator.of(c).push(MaterialPageRoute<void>(builder: (_) => page));
  }

  Widget _button(
    IconData icon,
    String label,
    VoidCallback onTap, {
    bool main = false,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: SizedBox(
      width: 260,
      height: 52,
      child: main
          ? FilledButton.icon(
              onPressed: onTap,
              icon: Icon(icon),
              label: Text(label),
            )
          : FilledButton.tonalIcon(
              onPressed: onTap,
              icon: Icon(icon),
              label: Text(label),
            ),
    ),
  );

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: state,
    builder: (context, _) {
      final d = state.data;
      final reward = state.dailyReward();
      return Scaffold(
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: Column(
                children: [
                  Logo(state.game),
                  Text(
                    title(state.game),
                    style: Theme.of(context).textTheme.headlineLarge,
                  ),
                  Text('🪙 ${d.coins}', style: const TextStyle(fontSize: 22)),
                  if (state.repo.recovered)
                    Text(
                      t('Kayıt onarıldı.', 'Save was repaired.'),
                      style: const TextStyle(color: Colors.red),
                    ),
                  if (state.saveFailed)
                    Text(
                      t('Kayıt yazılamadı!', 'Could not save!'),
                      style: const TextStyle(color: Colors.red),
                    ),
                  const SizedBox(height: 16),
                  if (state.game == GameId.basket)
                    _button(
                      Icons.play_arrow,
                      t('Oyna', 'Play'),
                      () => _go(context, BasketScreen(state)),
                      main: true,
                    )
                  else ...[
                    _button(
                      Icons.play_arrow,
                      t('Bölüm ${d.level}', 'Level ${d.level}'),
                      () =>
                          _go(context, ServeScreen(state, LevelSpec(d.level))),
                      main: true,
                    ),
                    _button(
                      Icons.map,
                      t('Bölümler', 'Levels'),
                      () => _go(context, Levels(state)),
                    ),
                    if (d.level > 5)
                      _button(
                        Icons.all_inclusive,
                        t(
                          'Sonsuz (${d.bestEndless})',
                          'Endless (${d.bestEndless})',
                        ),
                        () => _go(
                          context,
                          ServeScreen(state, LevelSpec(8, endless: true)),
                        ),
                      ),
                    _button(
                      Icons.upgrade,
                      t('Geliştir', 'Upgrades'),
                      () => _go(context, Upgrades(state)),
                    ),
                  ],
                  if (reward > 0)
                    _button(
                      Icons.card_giftcard,
                      t('Günlük hediye +$reward', 'Daily gift +$reward'),
                      () {
                        state.claimDaily();
                        Audio.play(Sfx.coin);
                      },
                    ),
                  if (shopEnabled)
                    _button(
                      Icons.shopping_bag,
                      t('Mağaza', 'Shop'),
                      () => _go(context, Shop(state, store)),
                    ),
                  _button(
                    Icons.emoji_events,
                    t('Başarılar', 'Achievements'),
                    () => _go(context, Awards(state)),
                  ),
                  _button(
                    Icons.settings,
                    t('Ayarlar', 'Settings'),
                    () => _go(context, Settings(state)),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    },
  );
}

class Page extends StatelessWidget {
  const Page(this.name, this.state, this.children, {super.key});
  final String Function() name;
  final AppState state;
  final List<Widget> Function(BuildContext) children;
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: state,
    builder: (context, _) => Scaffold(
      appBar: AppBar(
        title: Text(name()),
        actions: [
          Padding(
            padding: const EdgeInsets.all(14),
            child: Text('🪙 ${state.data.coins}'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(12),
        children: children(context),
      ),
    ),
  );
}

class Levels extends StatelessWidget {
  const Levels(this.state, {super.key});
  final AppState state;
  @override
  Widget build(BuildContext context) =>
      Page(() => t('Bölümler', 'Levels'), state, (context) {
        final top = state.data.level;
        return [
          Wrap(
            spacing: 10,
            runSpacing: 10,
            children: [
              for (var n = 1; n <= top + 4; n++)
                SizedBox(
                  width: 76,
                  height: 66,
                  child: FilledButton.tonal(
                    style: FilledButton.styleFrom(padding: EdgeInsets.zero),
                    onPressed: n > top
                        ? null
                        : () => Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => ServeScreen(state, LevelSpec(n)),
                            ),
                          ),
                    child: Text(
                      '$n\n${'★' * (state.data.stars[n] ?? 0)}',
                      textAlign: TextAlign.center,
                    ),
                  ),
                ),
            ],
          ),
        ];
      });
}

class Upgrades extends StatelessWidget {
  const Upgrades(this.state, {super.key});
  final AppState state;
  @override
  Widget build(BuildContext context) => Page(
    () => t('Geliştir', 'Upgrades'),
    state,
    (context) => [
      for (final e in upgradeInfo.entries)
        Builder(
          builder: (context) {
            final lv = state.data.upgrades[e.key] ?? 0;
            return Card(
              child: ListTile(
                title: Text(t(e.value.$1, e.value.$2)),
                subtitle: Text('${'●' * lv}${'○' * (3 - lv)}'),
                trailing: FilledButton(
                  onPressed: lv >= 3 || state.data.coins < upgradeCost(lv)
                      ? null
                      : () {
                          state.data.upgrades[e.key] = lv + 1;
                          state.spend(upgradeCost(lv));
                          Audio.play(Sfx.coin);
                        },
                  child: Text(lv >= 3 ? 'MAX' : '🪙 ${upgradeCost(lv)}'),
                ),
              ),
            );
          },
        ),
    ],
  );
}

class Shop extends StatelessWidget {
  const Shop(this.state, this.store, {super.key});
  final AppState state;
  final Store store;
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) => Page(
      () => t('Mağaza', 'Shop'),
      state,
      (context) => [
        if (!store.available)
          Card(
            child: ListTile(
              leading: const Icon(Icons.cloud_off),
              title: Text(t('Mağaza şu an kapalı.', 'Store is unavailable.')),
            ),
          ),
        if (store.message != null)
          Text(
            store.message == 'unverified'
                ? t(
                    'Ödeme doğrulanıyor, sonra tekrar denenecek.',
                    'Payment not verified yet. Will retry.',
                  )
                : t('Satın alma başarısız.', 'Purchase failed.'),
            style: const TextStyle(color: Colors.red),
          ),
        for (final p in products)
          Card(
            child: ListTile(
              title: Text(t(p.tr, p.en)),
              trailing: FilledButton(
                onPressed:
                    !store.available ||
                        store.details[p.id] == null ||
                        (!p.consumable && state.data.owned.contains(p.id))
                    ? null
                    : () => store.buy(p),
                child: Text(
                  !p.consumable && state.data.owned.contains(p.id)
                      ? '✓'
                      : store.details[p.id]?.price ?? '—',
                ),
              ),
            ),
          ),
        TextButton(
          onPressed: store.available ? store.restore : null,
          child: Text(t('Satın alımları geri yükle', 'Restore purchases')),
        ),
      ],
    ),
  );
}

class Awards extends StatelessWidget {
  const Awards(this.state, {super.key});
  final AppState state;
  @override
  Widget build(BuildContext context) => Page(
    () => t('Başarılar', 'Achievements'),
    state,
    (_) => [
      for (final a in achievements)
        ListTile(
          leading: Icon(
            state.data.achievements.contains(a.id)
                ? Icons.emoji_events
                : Icons.lock,
          ),
          title: Text(t(a.tr, a.en)),
          trailing: const Text('+50 🪙'),
        ),
    ],
  );
}

class Settings extends StatelessWidget {
  const Settings(this.state, {super.key});
  final AppState state;
  @override
  Widget build(BuildContext context) =>
      Page(() => t('Ayarlar', 'Settings'), state, (context) {
        final d = state.data;
        SwitchListTile sw(
          String label,
          bool v,
          void Function(bool) set, [
          String? sub,
        ]) => SwitchListTile(
          title: Text(label),
          subtitle: sub == null ? null : Text(sub),
          value: v,
          onChanged: (x) {
            set(x);
            state.save();
          },
        );
        return [
          sw(t('Ses', 'Sound'), d.sound, (v) => d.sound = v),
          sw(t('Titreşim', 'Vibration'), d.haptics, (v) => d.haptics = v),
          if (state.game != GameId.basket)
            sw(
              t('Rahat mod', 'Relaxed mode'),
              d.relaxed,
              (v) => d.relaxed = v,
              t('Müşteri sabrı tükenmez.', 'Customers never leave.'),
            ),
          ListTile(
            title: const Text('Dil / Language'),
            trailing: SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'tr', label: Text('TR')),
                ButtonSegment(value: 'en', label: Text('EN')),
              ],
              selected: {lang},
              onSelectionChanged: (s) {
                d.lang = s.first;
                state.save();
              },
            ),
          ),
          ListTile(
            title: Text(t('Gizlilik', 'Privacy')),
            subtitle: Text(
              t(
                'Veriler cihazında kalır. Reklam, takip yok.',
                'Data stays on your device. No ads, no tracking.',
              ),
            ),
          ),
        ];
      });
}
