import 'dart:math';

import '../core/save.dart';

const cols = 6, rows = 6, maxTier = 5, maxEnergy = 100, energySeconds = 20;
const chains = ['bread', 'veg', 'sweet'];

/// Item ids look like "veg:3".
String item(String chain, int tier) => '$chain:$tier';
String chainOf(String s) => s.split(':').first;
int tierOf(String s) =>
    (int.tryParse(s.split(':').last) ?? 1).clamp(1, maxTier);
bool validItem(String s) =>
    chains.contains(chainOf(s)) && RegExp(r'^[a-z]+:[1-5]$').hasMatch(s);

const renovationCost = [80, 140, 220, 320, 440, 580, 740, 900];

class MergeGame {
  MergeGame(this.d, {Random? rng, int? now}) : rng = rng ?? Random() {
    if (d.board.length != cols * rows)
      d.board = List.filled(cols * rows, null, growable: true);
    for (var i = 0; i < d.board.length; i++) {
      if (d.board[i] != null && !validItem(d.board[i]!)) d.board[i] = null;
    }
    d.orders.removeWhere((o) => !validItem(o));
    _fillOrders();
    regen(now);
  }
  final SaveData d;
  final Random rng;

  void regen([int? now]) {
    now ??= DateTime.now().millisecondsSinceEpoch ~/ 1000;
    if (d.energy >= maxEnergy || d.energyStamp == 0 || d.energyStamp > now) {
      d.energyStamp = now;
      return;
    }
    final gained = (now - d.energyStamp) ~/ energySeconds;
    if (gained > 0) {
      d.energy = min(maxEnergy, d.energy + gained);
      d.energyStamp += gained * energySeconds;
    }
  }

  bool spawn(String chain) {
    final free = [
      for (var i = 0; i < d.board.length; i++)
        if (d.board[i] == null) i,
    ];
    if (d.energy <= 0 || free.isEmpty || !chains.contains(chain)) return false;
    d.energy--;
    d.board[free[rng.nextInt(free.length)]] = item(
      chain,
      rng.nextInt(8) == 0 ? 2 : 1,
    );
    return true;
  }

  /// Merge equal items, or move to an empty cell, or swap.
  bool drop(int from, int to) {
    if (from == to ||
        from < 0 ||
        to < 0 ||
        from >= d.board.length ||
        to >= d.board.length) {
      return false;
    }
    final a = d.board[from], b = d.board[to];
    if (a == null) return false;
    if (a == b && tierOf(a) < maxTier) {
      d.board[to] = item(chainOf(a), tierOf(a) + 1);
      d.board[from] = null;
      return true;
    }
    d.board[to] = a;
    d.board[from] = b;
    return false;
  }

  int sell(int i) {
    final s = d.board[i];
    if (s == null) return 0;
    final v = tierOf(s);
    d.board[i] = null;
    d.coins += v;
    return v;
  }

  void _fillOrders() {
    final top = min(maxTier, 2 + d.delivered ~/ 3);
    for (var tries = 0; d.orders.length < 3; tries++) {
      final o = item(
        chains[rng.nextInt(chains.length)],
        2 + rng.nextInt(top - 1),
      );
      // Prefer three different dishes.
      if (tries > 20 || !d.orders.contains(o)) d.orders.add(o);
    }
  }

  bool canDeliver(int order) =>
      order < d.orders.length && d.board.contains(d.orders[order]);

  static int reward(String o) => 6 * (1 << (tierOf(o) - 1));

  /// Called after the basket arrived. [care] is 0..1 from the drop mini-game.
  int complete(int order, double care) {
    if (!canDeliver(order)) return 0;
    final o = d.orders[order];
    d.board[d.board.indexOf(o)] = null;
    d.orders.removeAt(order);
    final coins = (reward(o) * (0.5 + care.clamp(0, 1))).round();
    d.coins += coins;
    d.delivered++;
    d.energy = min(maxEnergy, d.energy + 8);
    _fillOrders();
    return coins;
  }

  bool renovate() {
    if (d.renovation >= renovationCost.length ||
        d.coins < renovationCost[d.renovation]) {
      return false;
    }
    d.coins -= renovationCost[d.renovation];
    d.renovation++;
    return true;
  }
}
