import 'dart:convert';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Versioned player data. Every field is validated on load.
class SaveData {
  static const version = 1;
  int coins = 0;
  int level = 1;
  Map<int, int> stars = {};
  Map<String, int> upgrades = {};
  Set<String> owned = {};
  Set<String> grantedPurchases = {};
  Set<String> achievements = {};
  int served = 0;
  int bestEndless = 0;
  int streak = 0;
  int lastDaily = 0; // epoch day
  String lang = '';
  bool sound = true, haptics = true, relaxed = false, tutorialSeen = false;
  // Basket game
  List<String?> board = [];
  List<String> orders = [];
  int energy = 100, energyStamp = 0, renovation = 0, delivered = 0;

  Map<String, dynamic> toJson() => {
    'v': version,
    'coins': coins,
    'level': level,
    'stars': stars.map((k, v) => MapEntry('$k', v)),
    'upgrades': upgrades,
    'owned': owned.toList(),
    'granted': grantedPurchases.toList(),
    'ach': achievements.toList(),
    'served': served,
    'endless': bestEndless,
    'streak': streak,
    'daily': lastDaily,
    'lang': lang,
    'sound': sound,
    'haptics': haptics,
    'relaxed': relaxed,
    'tutorial': tutorialSeen,
    'board': board,
    'orders': orders,
    'energy': energy,
    'eStamp': energyStamp,
    'reno': renovation,
    'delivered': delivered,
  };

  static SaveData fromJson(Map<String, dynamic> j) {
    int n(String k, int d, [int max = 100000000]) {
      final v = j[k];
      return v is int ? v.clamp(0, max) : d;
    }

    bool b(String k, bool d) => j[k] is bool ? j[k] as bool : d;
    Set<String> set(String k) =>
        j[k] is List ? (j[k] as List).whereType<String>().toSet() : {};
    Map<String, int> ints(String k, int max) => j[k] is Map
        ? {
            for (final e in (j[k] as Map).entries)
              if (e.value is int) '${e.key}': (e.value as int).clamp(0, max),
          }
        : {};

    final s = SaveData()
      ..coins = n('coins', 0)
      ..level = max(1, n('level', 1, 999))
      ..upgrades = ints('upgrades', 3)
      ..owned = set('owned')
      ..grantedPurchases = set('granted')
      ..achievements = set('ach')
      ..served = n('served', 0)
      ..bestEndless = n('endless', 0)
      ..streak = n('streak', 0)
      ..lastDaily = n('daily', 0)
      ..lang = j['lang'] is String ? j['lang'] as String : ''
      ..sound = b('sound', true)
      ..haptics = b('haptics', true)
      ..relaxed = b('relaxed', false)
      ..tutorialSeen = b('tutorial', false)
      ..energy = n('energy', 100, 999)
      ..energyStamp = n('eStamp', 0, 1 << 52)
      ..renovation = n('reno', 0, 99)
      ..delivered = n('delivered', 0);
    for (final e in ints('stars', 3).entries) {
      final k = int.tryParse(e.key);
      if (k != null) s.stars[k] = e.value;
    }
    if (j['board'] is List) {
      s.board = (j['board'] as List)
          .map((e) => e is String ? e : null)
          .toList();
    }
    if (j['orders'] is List) {
      s.orders = (j['orders'] as List).whereType<String>().toList();
    }
    return s;
  }
}

/// Stores the save with an HMAC and a backup copy. The HMAC only deters casual
/// editing: real purchases are verified on the server.
class SaveRepository {
  SaveRepository(this.prefs, this.slot);
  final SharedPreferences prefs;
  final String slot;
  bool recovered = false;

  String get _main => '$slot.save';
  String get _backup => '$slot.save.bak';

  List<int> _key() {
    var k = prefs.getString('$slot.key');
    if (k == null) {
      final r = Random.secure();
      k = base64Encode(List.generate(32, (_) => r.nextInt(256)));
      prefs.setString('$slot.key', k);
    }
    return base64Decode(k);
  }

  String encode(SaveData d) {
    final body = jsonEncode(d.toJson());
    final mac = Hmac(sha256, _key()).convert(utf8.encode(body)).toString();
    return jsonEncode({'body': body, 'mac': mac});
  }

  SaveData? _decode(String? raw) {
    if (raw == null) return null;
    try {
      final env = jsonDecode(raw) as Map<String, dynamic>;
      final body = env['body'] as String;
      final mac = Hmac(sha256, _key()).convert(utf8.encode(body)).toString();
      if (mac != env['mac']) return null;
      return SaveData.fromJson(jsonDecode(body) as Map<String, dynamic>);
    } catch (_) {
      return null;
    }
  }

  SaveData load() {
    final raw = prefs.getString(_main);
    final main = _decode(raw);
    if (main != null) return main;
    final bak = _decode(prefs.getString(_backup));
    recovered = raw != null;
    return bak ?? SaveData();
  }

  Future<bool> store(SaveData d) async {
    try {
      final old = prefs.getString(_main);
      if (old != null && _decode(old) != null) {
        await prefs.setString(_backup, old);
      }
      return await prefs.setString(_main, encode(d));
    } catch (_) {
      return false;
    }
  }
}
