import 'dart:math';
import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/services.dart';

enum Sfx { tap, pour, coin, bad, win }

/// All sounds are synthesized here, so there are no third-party assets.
class Audio {
  Audio._();
  static bool sound = true, haptics = true;
  static final _players = <Sfx, AudioPlayer>{};

  static const _notes = <Sfx, List<double>>{
    Sfx.tap: [660],
    Sfx.pour: [320, 390],
    Sfx.coin: [880, 1320],
    Sfx.bad: [220, 160],
    Sfx.win: [523, 659, 784, 1047],
  };

  static Uint8List wav(List<double> notes, {int rate = 22050}) {
    final per = rate * 8 ~/ 100;
    final total = per * notes.length;
    final d = ByteData(44 + total * 2);
    void str(int o, String s) {
      for (var i = 0; i < s.length; i++) {
        d.setUint8(o + i, s.codeUnitAt(i));
      }
    }

    str(0, 'RIFF');
    d.setUint32(4, 36 + total * 2, Endian.little);
    str(8, 'WAVEfmt ');
    d.setUint32(16, 16, Endian.little);
    d.setUint16(20, 1, Endian.little);
    d.setUint16(22, 1, Endian.little);
    d.setUint32(24, rate, Endian.little);
    d.setUint32(28, rate * 2, Endian.little);
    d.setUint16(32, 2, Endian.little);
    d.setUint16(34, 16, Endian.little);
    str(36, 'data');
    d.setUint32(40, total * 2, Endian.little);
    for (var i = 0; i < total; i++) {
      final f = notes[i ~/ per];
      final env = 1 - (i % per) / per;
      final v = sin(2 * pi * f * i / rate) * env * 9000;
      d.setInt16(44 + i * 2, v.round(), Endian.little);
    }
    return d.buffer.asUint8List();
  }

  static Future<void> play(Sfx s) async {
    if (haptics) {
      s == Sfx.bad
          ? HapticFeedback.heavyImpact()
          : HapticFeedback.selectionClick();
    }
    if (!sound) return;
    try {
      final p = _players[s] ??= AudioPlayer();
      await p.stop();
      await p.play(BytesSource(wav(_notes[s]!), mimeType: 'audio/wav'));
    } catch (_) {
      // Sound is optional: never break the game over it.
    }
  }
}
