import 'dart:convert';

import 'package:flame/components.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lezzet_games/basket/drop_game.dart';
import 'package:lezzet_games/basket/merge.dart';
import 'package:lezzet_games/core/app_state.dart';
import 'package:lezzet_games/core/audio.dart';
import 'package:lezzet_games/core/save.dart';
import 'package:lezzet_games/core/store.dart';
import 'package:lezzet_games/serve/engine.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Plays like an attentive person: one action every [react] seconds.
ServeEngine bot(
  int level, {
  bool iced = false,
  double react = .7,
  int seed = 1,
}) {
  final g = ServeEngine(LevelSpec(level), iced: iced, seed: seed);
  var wait = 0.0;
  while (!g.over) {
    g.tick(.1);
    wait -= .1;
    if (wait > 0) continue;
    wait = react;
    if (g.customers.isEmpty) continue;
    final c = g.customers.reduce((a, b) => a.left < b.left ? a : b);
    if (g.tray.any((d) => c.order.any(d.matches))) {
      g.serve(c);
      continue;
    }
    if (g.tray.length >= g.traySize) {
      g.removeFromTray(0);
      continue;
    }
    final want = c.order.first;
    final cup = g.cup;
    if (cup.strength < want.strength && !cup.water) {
      if (!g.addShot() && g.brewing == 0) g.brew();
    } else if (cup.strength != want.strength) {
      g.trash();
    } else if (cup.extra < want.extra) {
      g.addExtra();
    } else if (cup.extra > want.extra) {
      g.trash();
    } else if (cup.ice != want.ice) {
      g.toggleIce();
    } else if (!cup.water) {
      g.addWater();
    } else {
      g.toTray();
    }
  }
  return g;
}

void main() {
  group('drink stand', () {
    test('every level up to 30 is winnable, both games', () {
      for (var level = 1; level <= 30; level++) {
        for (final iced in [false, true]) {
          final wins = [
            for (var s = 0; s < 5; s++)
              bot(level, iced: iced, seed: s).stars > 0,
          ].where((w) => w).length;
          expect(
            wins,
            greaterThanOrEqualTo(3),
            reason: 'level $level iced $iced',
          );
        }
      }
    });
    test('slow beginners pass the first levels', () {
      for (var level = 1; level <= 4; level++) {
        expect(
          bot(level, react: 1.6).stars,
          greaterThan(0),
          reason: 'level $level',
        );
      }
    });
    test('idle player loses', () {
      final g = ServeEngine(LevelSpec(1), seed: 1);
      while (!g.over) {
        g.tick(.2);
      }
      expect(g.stars, 0);
      expect(g.lost, greaterThan(0));
    });
    test('rules', () {
      final g = ServeEngine(LevelSpec(1), seed: 1);
      expect(g.addWater(), false);
      expect(g.toTray(), false);
      expect(g.brew(), false, reason: 'pot already full');
      g.addShot();
      g.addWater();
      expect(g.addShot(), false, reason: 'no brew after water');
      expect(g.toTray(), true);
      g.tick(100);
      expect(g.timeLeft, greaterThan(70), reason: 'frame stall is clamped');
    });
    test('relaxed customers never leave; endless ends after 3 lost', () {
      final r = ServeEngine(LevelSpec(3), relaxed: true, seed: 1);
      while (!r.over) {
        r.tick(.25);
      }
      expect(r.lost, 0);
      final e = ServeEngine(LevelSpec(8, endless: true), seed: 1);
      for (var i = 0; i < 5000 && !e.over; i++) {
        e.tick(.25);
      }
      expect(e.over, true);
    });
  });

  test('delivery mini-game is always winnable', () {
    for (var seed = 0; seed < 50; seed++) {
      double? care;
      final g = DropGame((c) => care = c, seed: seed)
        ..onGameResize(Vector2(360, 640));
      g.holding = true;
      g.targetX = g.goalX;
      for (var i = 0; i < 2000 && care == null; i++) {
        g.update(.016);
      }
      expect(care, isNotNull, reason: 'seed $seed');
    }
  });

  group('basket merge', () {
    test('spawn, merge, deliver, renovate', () {
      final d = SaveData();
      final g = MergeGame(d, now: 1000);
      d.board[0] = 'veg:1';
      d.board[1] = 'veg:1';
      expect(g.drop(0, 1), true);
      expect(d.board[1], 'veg:2');
      d.board[2] = d.orders[0];
      expect(g.complete(0, 1), greaterThan(0));
      expect(d.orders.length, 3);
      expect(g.complete(9, 1), 0);
      d.coins = 80;
      expect(g.renovate(), true);
      expect(g.renovate(), false);
    });
    test('energy regenerates and ignores a rewound clock', () {
      final d = SaveData()
        ..energy = 0
        ..energyStamp = 1000;
      final g = MergeGame(d, now: 1000 + energySeconds * 3);
      expect(d.energy, 3);
      g.regen(5);
      expect(d.energy, 3);
      g.regen(5 + energySeconds * 1000);
      expect(d.energy, maxEnergy);
    });
    test('full board and corrupt items are safe', () {
      final d = SaveData()..board = List.filled(36, 'junk');
      final g = MergeGame(d);
      expect(d.board.every((e) => e == null), true);
      d.board = List.filled(36, 'veg:5', growable: true);
      expect(g.spawn('veg'), false);
      expect(g.drop(0, 1), false, reason: 'top tier does not merge');
      expect(g.sell(0), 5);
    });
  });

  group('save and security', () {
    late SharedPreferences prefs;
    setUp(() async {
      SharedPreferences.setMockInitialValues({});
      prefs = await SharedPreferences.getInstance();
    });
    test('round trip', () async {
      final r = SaveRepository(prefs, 'x');
      final d = SaveData()
        ..coins = 77
        ..stars = {1: 3}
        ..board = ['veg:1', null];
      await r.store(d);
      final back = r.load();
      expect((back.coins, back.stars[1], back.board.length), (77, 3, 2));
    });
    test('tampered or broken save falls back to backup', () async {
      final r = SaveRepository(prefs, 'x');
      await r.store(SaveData()..coins = 10);
      await r.store(SaveData()..coins = 20);
      final env =
          jsonDecode(prefs.getString('x.save')!) as Map<String, dynamic>;
      env['body'] = (env['body'] as String).replaceFirst(
        '"coins":20',
        '"coins":999999',
      );
      await prefs.setString('x.save', jsonEncode(env));
      expect(r.load().coins, 10);
      expect(r.recovered, true);
      await prefs.setString('x.save', '{{{');
      await prefs.setString('x.save.bak', 'nope');
      expect(r.load().coins, 0);
    });
    test('wrong types are rejected field by field', () {
      final d = SaveData.fromJson({
        'coins': 'many',
        'level': -5,
        'stars': 7,
        'upgrades': {'brew': 99},
        'board': 'x',
      });
      expect((d.coins, d.level, d.upgrades['brew']), (0, 1, 3));
    });
    test('purchase grants once; verification fails closed', () async {
      final app = AppState(GameId.cay, SaveRepository(prefs, 'x'), SaveData());
      final store = Store(app);
      expect(store.grant('coins_small', 'r1'), true);
      expect(store.grant('coins_small', 'r1'), false);
      expect(store.grant('unknown', 'r2'), false);
      expect(app.data.coins, 500);
      expect(await verifyPurchase('a', 'b', 'c'), false);
    });
    test('daily gift once per day, not after clock rewind', () {
      final app = AppState(GameId.cay, SaveRepository(prefs, 'x'), SaveData());
      final day = DateTime(2027, 1, 10);
      expect(app.claimDaily(day), 40);
      expect(app.claimDaily(day), 0);
      expect(app.claimDaily(day.add(const Duration(days: 1))), 60);
      expect(app.claimDaily(day), 0);
      expect(app.claimDaily(day.add(const Duration(days: 5))), 40);
    });
    test('sound is a valid wav', () {
      final w = Audio.wav([440]);
      expect(String.fromCharCodes(w.sublist(0, 4)), 'RIFF');
    });
  });
}
