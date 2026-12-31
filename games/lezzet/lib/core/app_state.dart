import 'package:flutter/foundation.dart';

import 'audio.dart';
import 'l10n.dart';
import 'save.dart';

enum GameId { cay, coffee, basket }

class Achievement {
  const Achievement(this.id, this.tr, this.en, this.test);
  final String id, tr, en;
  final bool Function(SaveData) test;
}

final achievements = [
  Achievement(
    'first',
    'İlk servis',
    'First order',
    (d) => d.served + d.delivered >= 1,
  ),
  Achievement(
    'fifty',
    '50 sipariş',
    '50 orders',
    (d) => d.served + d.delivered >= 50,
  ),
  Achievement('level10', '10. bölüm', 'Reach level 10', (d) => d.level > 10),
  Achievement('rich', '2000 altın', '2000 coins', (d) => d.coins >= 2000),
  Achievement('week', '7 gün üst üste', '7-day streak', (d) => d.streak >= 7),
  Achievement(
    'reno',
    'Apartmanı yenile',
    'Renovate the building',
    (d) => d.renovation >= 8,
  ),
];

class AppState extends ChangeNotifier {
  AppState(this.game, this.repo, this.data) {
    apply();
  }
  final GameId game;
  final SaveRepository repo;
  final SaveData data;
  bool saveFailed = false;

  /// Bundle ids on iOS cannot contain underscores.
  String get packageName => defaultTargetPlatform == TargetPlatform.iOS
      ? 'com.mervekokmen.lezzetgames.${game.name}'
      : 'com.mervekokmen.lezzet_games.${game.name}';

  void apply() {
    initLang(data.lang);
    Audio.sound = data.sound;
    Audio.haptics = data.haptics;
  }

  Future<void> save() async {
    for (final a in achievements) {
      if (a.test(data) && data.achievements.add(a.id)) data.coins += 50;
    }
    apply();
    notifyListeners();
    final ok = await repo.store(data);
    if (ok == saveFailed) {
      saveFailed = !ok;
      notifyListeners();
    }
  }

  static int epochDay(DateTime n) =>
      DateTime.utc(n.year, n.month, n.day).millisecondsSinceEpoch ~/ 86400000;

  /// Reward for today, or 0 if already taken (or the clock was turned back).
  int dailyReward([DateTime? now]) {
    final day = epochDay(now ?? DateTime.now());
    if (day <= data.lastDaily) return 0;
    final streak = day == data.lastDaily + 1 ? data.streak + 1 : 1;
    return 40 + 20 * (streak - 1).clamp(0, 6);
  }

  int claimDaily([DateTime? now]) {
    final reward = dailyReward(now);
    if (reward == 0) return 0;
    final day = epochDay(now ?? DateTime.now());
    data.streak = day == data.lastDaily + 1 ? data.streak + 1 : 1;
    data.lastDaily = day;
    data.coins += reward;
    save();
    return reward;
  }

  bool spend(int cost) {
    if (data.coins < cost) return false;
    data.coins -= cost;
    save();
    return true;
  }
}
