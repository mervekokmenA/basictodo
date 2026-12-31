import 'dart:async';
import 'dart:ui';

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'core/app_state.dart';
import 'core/save.dart';
import 'core/store.dart';
import 'home.dart';

Future<void> runLezzet(GameId game) async {
  runZonedGuarded(() async {
    WidgetsFlutterBinding.ensureInitialized();
    FlutterError.onError = (d) => FlutterError.presentError(d);
    PlatformDispatcher.instance.onError = (e, s) {
      debugPrint('$e\n$s');
      return true;
    };
    ErrorWidget.builder = (_) => const Material(
      child: Center(
        child: Text(
          '⚠️  Restart / Yeniden başlat',
          textDirection: TextDirection.ltr,
        ),
      ),
    );
    try {
      final prefs = await SharedPreferences.getInstance();
      final repo = SaveRepository(prefs, game.name);
      final state = AppState(game, repo, repo.load());
      final store = Store(state);
      unawaited(store.init());
      runApp(LezzetApp(state, store));
    } catch (e) {
      debugPrint('$e');
      runApp(
        MaterialApp(
          home: Scaffold(
            body: Center(
              child: FilledButton(
                onPressed: () => runLezzet(game),
                child: const Text('Retry / Tekrar dene'),
              ),
            ),
          ),
        ),
      );
    }
  }, (e, s) => debugPrint('$e\n$s'));
}

Color seedFor(GameId g, bool gold) => gold
    ? const Color(0xFFC9971C)
    : switch (g) {
        GameId.cay => const Color(0xFFB03A2E),
        GameId.coffee => const Color(0xFF00796B),
        GameId.basket => const Color(0xFF5E7D32),
      };

class LezzetApp extends StatelessWidget {
  const LezzetApp(this.state, this.store, {super.key});
  final AppState state;
  final Store store;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: state,
    builder: (_, __) => MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: seedFor(
          state.game,
          state.data.owned.contains('theme_gold'),
        ),
        useMaterial3: true,
      ),
      // Phone-shaped column on wide screens.
      builder: (_, child) => ColoredBox(
        color: const Color(0xFF222222),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 480),
            child: child,
          ),
        ),
      ),
      home: Home(state, store),
    ),
  );
}
