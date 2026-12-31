import 'package:flutter_test/flutter_test.dart';
import 'package:lezzet_games/app.dart';
import 'package:lezzet_games/core/app_state.dart';
import 'package:lezzet_games/core/audio.dart';
import 'package:lezzet_games/core/save.dart';
import 'package:lezzet_games/core/store.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<AppState> boot(
  WidgetTester tester,
  GameId game, [
  SaveData? data,
]) async {
  tester.view.physicalSize = const Size(360, 640); // small phone
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  SharedPreferences.setMockInitialValues({});
  final repo = SaveRepository(await SharedPreferences.getInstance(), game.name);
  final state = AppState(game, repo, data ?? (SaveData()..lang = 'tr'));
  Audio.sound = false;
  state.data.sound = false;
  await tester.pumpWidget(LezzetApp(state, Store(state)));
  await tester.pumpAndSettle();
  return state;
}

Future<void> tapText(WidgetTester t, String text) async {
  await t.ensureVisible(find.textContaining(text).first);
  await t.tap(find.textContaining(text).first);
  await t.pump(const Duration(milliseconds: 500));
  await t.pump(const Duration(milliseconds: 500));
}

void main() {
  for (final game in [GameId.cay, GameId.coffee]) {
    testWidgets('$game: play, pause, serve feedback, finish, progress', (
      t,
    ) async {
      final state = await boot(t, game);
      await tapText(t, 'Bölüm 1');
      await t.tap(find.byKey(const Key('start')));
      for (var i = 0; i < 6; i++) {
        await t.pump(const Duration(milliseconds: 250));
      }
      await t.tap(find.byKey(const Key('seat0')));
      await t.pump(const Duration(milliseconds: 100));
      expect(find.text('Önce tepsiye koy.'), findsOneWidget);
      await t.tap(find.byKey(const Key('shot')));
      await t.tap(find.byKey(const Key('water')));
      await t.tap(find.byKey(const Key('totray')));
      await t.tap(find.byKey(const Key('pause')));
      await t.pump(const Duration(milliseconds: 100));
      expect(find.text('Duraklatıldı'), findsOneWidget);
      await tapText(t, 'Devam');
      for (var i = 0; i < 400; i++) {
        await t.pump(const Duration(milliseconds: 250));
      }
      expect(find.text('Tekrar dene!'), findsOneWidget);
      await tapText(t, 'Menü');
      expect(state.data.tutorialSeen, true);
      expect(t.takeException(), isNull);
    });
  }

  for (final game in GameId.values) {
    testWidgets('$game: every menu page opens on a small phone, TR and EN', (
      t,
    ) async {
      final state = await boot(t, game, SaveData()..coins = 5000);
      for (final lang in ['tr', 'en']) {
        state.data.lang = lang;
        await state.save();
        await t.pumpAndSettle();
        for (final page in [
          if (game != GameId.basket) ...[
            ('Bölümler', 'Levels'),
            ('Geliştir', 'Upgrades'),
          ],
          ('Mağaza', 'Shop'),
          ('Başarılar', 'Achievements'),
          ('Ayarlar', 'Settings'),
        ]) {
          await tapText(t, lang == 'tr' ? page.$1 : page.$2);
          await t.pumpAndSettle();
          expect(t.takeException(), isNull, reason: '$page');
          await t.pageBack();
          await t.pumpAndSettle();
        }
      }
    });
  }

  for (final lang in ['tr', 'en']) {
    testWidgets('late level with full counter fits a small phone ($lang)', (
      t,
    ) async {
      final data = SaveData()
        ..level = 8
        ..tutorialSeen = true
        ..upgrades = {'tray': 3}
        ..lang = lang;
      await boot(t, GameId.coffee, data);
      debugPrint(
        t.widgetList<Text>(find.byType(Text)).map((w) => w.data).join(' / '),
      );
      await tapText(t, lang == 'tr' ? 'Bölüm 8' : 'Level 8');
      for (var i = 0; i < 140; i++) {
        await t.pump(const Duration(milliseconds: 250));
        expect(t.takeException(), isNull);
      }
      for (var n = 0; n < 5; n++) {
        for (final k in ['shot', 'water', 'extra', 'ice', 'totray']) {
          await t.tap(find.byKey(Key(k)));
        }
        await t.pump(const Duration(milliseconds: 100));
      }
      expect(t.takeException(), isNull);
    });
  }

  testWidgets('basket: merge, send, drop game, reward', (t) async {
    final data = SaveData()
      ..tutorialSeen = true
      ..lang = 'tr';
    final state = await boot(t, GameId.basket, data);
    await tapText(t, 'Oyna');
    await t.tap(find.byKey(const Key('spawn_veg')));
    await t.pump();
    expect(state.data.energy, 99);
    // Put the first order on the board, then deliver it.
    state.data.board[35] = state.data.orders[0];
    await t.pump(const Duration(seconds: 1));
    await t.tap(find.byKey(const Key('send0')));
    for (var i = 0; i < 4; i++) {
      await t.pump(const Duration(milliseconds: 300));
    }
    await t.pageBack(); // leaving must not consume the dish
    for (var i = 0; i < 4; i++) {
      await t.pump(const Duration(milliseconds: 300));
    }
    expect(state.data.delivered, 0);
    expect(t.takeException(), isNull);
  });
}
