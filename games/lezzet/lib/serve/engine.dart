import 'dart:math';

/// Pure game rules for both drink stands. No Flutter imports, fully testable.
class Drink {
  Drink([
    this.strength = 0,
    this.water = false,
    this.extra = 0,
    this.ice = false,
  ]);
  int strength; // 1..3 shots of concentrate
  bool water; // hot water (tea) or milk (coffee)
  int extra; // sugar cubes or syrup pumps, 0..2
  bool ice; // coffee stand only

  bool get ready => strength > 0 && water;
  bool matches(Drink o) =>
      strength == o.strength &&
      water == o.water &&
      extra == o.extra &&
      ice == o.ice;
}

class Customer {
  Customer(this.seat, this.order, this.patience, this.face, this.credit)
    : left = patience;
  final int seat, face;
  final List<Drink> order;
  final double patience;
  final bool credit; // pays later, with a bonus
  double left;
  double get mood => (left / patience).clamp(0, 1);
}

class LevelSpec {
  LevelSpec(this.number, {this.endless = false});
  final int number;
  final bool endless;
  double get duration => 75 + min(number, 10) * 3;
  int get goal => min(160, 90 + number * 10);
  double get spawnEvery => max(3.5, 9 - number * 0.3);
  double get patience => max(28, 45 - number * 0.9);
  int get seats => number < 3 ? 2 : (number < 6 ? 3 : 4);
  int get maxStrength => number < 2 ? 2 : 3;
  bool get extras => number >= 3;
  bool get ice => number >= 5;
  int get maxItems => number < 7 ? 1 : 2;
}

enum Serve { ok, wrong, nothing }

class ServeEngine {
  ServeEngine(
    this.spec, {
    this.iced = false,
    this.relaxed = false,
    Map<String, int> upgrades = const {},
    int? seed,
  }) : brewTime = 6.0 - 1.4 * (upgrades['brew'] ?? 0),
       potSize = 8 + 3 * (upgrades['pot'] ?? 0),
       traySize = 2 + (upgrades['tray'] ?? 0),
       patienceBoost = 1 + 0.15 * (upgrades['seat'] ?? 0),
       tipBoost = 1 + 0.2 * (upgrades['tip'] ?? 0),
       _rng = Random(seed) {
    pot = potSize;
    timeLeft = spec.duration;
  }

  final LevelSpec spec;
  final bool iced, relaxed;
  final double brewTime, patienceBoost, tipBoost;
  final int potSize, traySize;
  final Random _rng;

  late int pot;
  double brewing = 0;
  late double timeLeft;
  double _spawnIn = 0.5;
  int coins = 0, served = 0, lost = 0, combo = 0, owed = 0;
  int _seated = 0;
  Drink cup = Drink();
  final tray = <Drink>[];
  final customers = <Customer>[];

  bool get over => spec.endless ? lost >= 3 : timeLeft <= 0;
  int get stars => coins >= spec.goal * 1.6
      ? 3
      : coins >= spec.goal * 1.25
      ? 2
      : coins >= spec.goal
      ? 1
      : 0;

  void tick(double dt) {
    if (over || dt <= 0) return;
    dt = min(dt, 0.25); // a stalled frame must not skip the game ahead
    if (!spec.endless) timeLeft -= dt;
    if (spec.endless) timeLeft += dt;
    if (brewing > 0) {
      brewing -= dt;
      if (brewing <= 0) {
        brewing = 0;
        pot = potSize;
      }
    }
    if (!relaxed) {
      for (final c in customers) {
        c.left -= dt;
      }
      final gone = customers.where((c) => c.left <= 0).length;
      if (gone > 0) {
        customers.removeWhere((c) => c.left <= 0);
        lost += gone;
        combo = 0;
      }
    }
    // Never leave the player waiting at an empty counter.
    if (customers.isEmpty) _spawnIn = min(_spawnIn, 1.2);
    _spawnIn -= dt;
    if (_spawnIn <= 0 && customers.length < spec.seats) {
      customers.add(_newCustomer());
      final ramp = spec.endless ? max(0.5, 1 - served * 0.01) : 1.0;
      _spawnIn = spec.spawnEvery * ramp;
    }
    if (over) coins += owed; // tabs are settled at closing time
    if (over) owed = 0;
  }

  Customer _newCustomer() {
    final taken = customers.map((c) => c.seat).toSet();
    final seat = List.generate(
      spec.seats,
      (i) => i,
    ).firstWhere((i) => !taken.contains(i));
    final count = 1 + _rng.nextInt(spec.maxItems);
    final order = List.generate(
      count,
      (_) => Drink(
        1 + _rng.nextInt(spec.maxStrength),
        true,
        spec.extras ? _rng.nextInt(3) : 0,
        iced && spec.ice && _rng.nextBool(),
      ),
    );
    _seated++;
    return Customer(
      seat,
      order,
      spec.patience * patienceBoost,
      _rng.nextInt(6),
      _seated % 5 == 0,
    );
  }

  bool addShot() {
    if (pot <= 0 || brewing > 0 || cup.strength >= 3 || cup.water) return false;
    cup.strength++;
    pot--;
    return true;
  }

  bool addWater() {
    if (cup.strength == 0 || cup.water) return false;
    cup.water = true;
    return true;
  }

  bool addExtra() {
    if (cup.strength == 0 || cup.extra >= 2) return false;
    cup.extra++;
    return true;
  }

  bool toggleIce() {
    if (!iced || cup.strength == 0) return false;
    cup.ice = !cup.ice;
    return true;
  }

  bool brew() {
    if (brewing > 0 || pot == potSize) return false;
    brewing = brewTime;
    return true;
  }

  void trash() => cup = Drink();
  bool toTray() {
    if (!cup.ready || tray.length >= traySize) return false;
    tray.add(cup);
    cup = Drink();
    return true;
  }

  void removeFromTray(int i) {
    if (i >= 0 && i < tray.length) tray.removeAt(i);
  }

  Serve serve(Customer c) {
    if (!customers.contains(c)) return Serve.nothing;
    var moved = false;
    for (var i = 0; i < tray.length;) {
      final hit = c.order.indexWhere(tray[i].matches);
      if (hit < 0) {
        i++;
        continue;
      }
      final d = tray.removeAt(i);
      c.order.removeAt(hit);
      moved = true;
      final pay = 8 + d.strength + d.extra + (d.ice ? 2 : 0);
      if (c.credit) {
        owed += (pay * 1.5).round();
      } else {
        coins += pay;
      }
    }
    if (!moved) {
      combo = 0;
      return tray.isEmpty ? Serve.nothing : Serve.wrong;
    }
    if (c.order.isEmpty) {
      combo++;
      served++;
      coins += (c.mood * 6 * tipBoost).round() + min(combo, 5);
      customers.remove(c);
    }
    return Serve.ok;
  }
}
