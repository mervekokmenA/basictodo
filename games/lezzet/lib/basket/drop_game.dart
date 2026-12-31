import 'dart:math';

import 'package:flame/events.dart';
import 'package:flame/game.dart';
import 'package:material_ui/material_ui.dart';

import '../core/l10n.dart';

/// The rope delivery: hold to lower, slide to steer, dodge, land softly.
class DropGame extends FlameGame with PanDetector {
  DropGame(this.onDone, {int? seed}) : _rng = Random(seed);
  final void Function(double care) onDone;
  final Random _rng;

  double anchorX = .5,
      targetX = .5,
      depth = .08,
      swing = 0,
      velocity = 0,
      wind = 0;
  double _clock = 0, care = 1, _hurt = 0;
  bool holding = false, done = false;
  late final List<Offset> obstacles = [
    Offset(.2 + _rng.nextDouble() * .25, .34),
    Offset(.55 + _rng.nextDouble() * .25, .52),
    Offset(.2 + _rng.nextDouble() * .5, .69),
  ];
  late final double goalX = .2 + _rng.nextDouble() * .6;
  static const goalY = .86;

  Offset get basket => Offset(anchorX + swing, depth);

  @override
  Color backgroundColor() => const Color(0xFFBFE3F5);

  @override
  void update(double dt) {
    super.update(dt);
    if (done || size.x == 0) return;
    dt = min(dt, .05);
    _clock += dt;
    wind = sin(_clock * .9) * .12;
    final old = anchorX;
    anchorX += (targetX - anchorX) * min(1, dt * 6);
    velocity +=
        (-swing * 9 + wind - velocity * 1.2) * dt - (anchorX - old) * .5;
    swing = (swing + velocity * dt).clamp(-.3, .3);
    if (holding) depth = min(goalY, depth + dt * .17);
    _hurt = max(0, _hurt - dt);
    for (final o in obstacles) {
      if (_hurt == 0 &&
          (basket.dx - o.dx).abs() < .12 &&
          (basket.dy - o.dy).abs() < .045) {
        care = max(0, care - .25);
        _hurt = 1;
        velocity += basket.dx < o.dx ? -.35 : .35;
      }
    }
    if (depth >= goalY) {
      final miss = (basket.dx - goalX).abs();
      if (miss < .11) {
        _finish(care);
      } else if (!holding) {
        depth -= dt * .1;
      }
    }
  }

  void _finish(double c) {
    done = true;
    onDone(c);
  }

  @override
  void onPanDown(DragDownInfo info) => _aim(info.eventPosition.widget.x);
  @override
  void onPanStart(DragStartInfo info) => _aim(info.eventPosition.widget.x);
  @override
  void onPanUpdate(DragUpdateInfo info) => _aim(info.eventPosition.widget.x);
  @override
  void onPanEnd(DragEndInfo info) => holding = false;
  @override
  void onPanCancel() => holding = false;

  void _aim(double x) {
    holding = true;
    targetX = (x / size.x).clamp(.1, .9);
  }

  @override
  void render(Canvas canvas) {
    super.render(canvas);
    final w = size.x, h = size.y;
    Offset p(Offset o) => Offset(o.dx * w, o.dy * h);
    final fill = Paint();
    // building
    canvas.drawRect(
      Rect.fromLTWH(0, h * .1, w, h),
      fill..color = const Color(0xFFF2D7B6),
    );
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 3; c++) {
        final rect = Rect.fromLTWH(
          w * (.08 + c * .31),
          h * (.15 + r * .19),
          w * .22,
          h * .11,
        );
        canvas.drawRRect(
          RRect.fromRectAndRadius(rect, const Radius.circular(8)),
          fill..color = const Color(0xFF8FB8CC),
        );
        canvas.drawRect(
          Rect.fromLTWH(rect.center.dx - 2, rect.top, 4, rect.height),
          fill..color = Colors.white,
        );
      }
    }
    // balcony
    canvas.drawRect(
      Rect.fromLTWH(0, h * .055, w, 10),
      fill..color = const Color(0xFF6D4C41),
    );
    for (var x = 8.0; x < w; x += 22) {
      canvas.drawRect(Rect.fromLTWH(x, h * .01, 4, h * .05), fill);
    }
    // obstacles: cat, air conditioner, laundry
    for (var i = 0; i < obstacles.length; i++) {
      final c = p(obstacles[i]);
      if (i == 0) {
        fill.color = const Color(0xFFEF8C3A);
        canvas.drawOval(
          Rect.fromCenter(center: c, width: w * .17, height: h * .045),
          fill,
        );
        final head = c + Offset(w * .08, -h * .022);
        canvas.drawCircle(head, w * .045, fill);
        for (final s in [-1.0, 1.0]) {
          canvas.drawPath(
            Path()
              ..moveTo(head.dx + s * w * .045, head.dy)
              ..lineTo(head.dx + s * w * .035, head.dy - w * .07)
              ..lineTo(head.dx + s * w * .008, head.dy - w * .04)
              ..close(),
            fill,
          );
          canvas.drawCircle(
            head + Offset(s * w * .017, -2),
            3,
            Paint()..color = Colors.black,
          );
        }
      } else if (i == 1) {
        final r = Rect.fromCenter(center: c, width: w * .2, height: h * .06);
        canvas.drawRRect(
          RRect.fromRectAndRadius(r, const Radius.circular(6)),
          fill..color = const Color(0xFFECEFF1),
        );
        for (var k = 1; k < 4; k++) {
          canvas.drawRect(
            Rect.fromLTWH(
              r.left + 8,
              r.top + k * r.height / 4,
              r.width - 16,
              2,
            ),
            fill..color = const Color(0xFF78909C),
          );
        }
      } else {
        canvas.drawRect(
          Rect.fromCenter(
            center: c + Offset(0, -h * .025),
            width: w * .24,
            height: 2,
          ),
          fill..color = Colors.black54,
        );
        for (var k = -1; k <= 1; k++) {
          canvas.drawRect(
            Rect.fromCenter(
              center: c + Offset(k * w * .07, 0),
              width: w * .055,
              height: h * .05,
            ),
            fill..color = [Colors.pink, Colors.white, Colors.indigo][k + 1],
          );
        }
      }
    }
    // neighbour window and hands
    final g = p(Offset(goalX, goalY));
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(
          center: g + Offset(0, h * .045),
          width: w * .28,
          height: h * .1,
        ),
        const Radius.circular(12),
      ),
      fill..color = const Color(0xFF5D4037),
    );
    canvas.drawCircle(
      g + Offset(0, h * .06),
      w * .055,
      fill..color = const Color(0xFFE0A77C),
    );
    for (final s in [-1.0, 1.0]) {
      canvas.drawCircle(g + Offset(s * w * .1, h * .015), w * .025, fill);
    }
    // rope and basket
    final b = p(basket);
    canvas.drawLine(
      Offset(anchorX * w, h * .06),
      b,
      Paint()
        ..color = const Color(0xFF4E342E)
        ..strokeWidth = 2,
    );
    final body = Path()
      ..moveTo(b.dx - w * .07, b.dy)
      ..lineTo(b.dx + w * .07, b.dy)
      ..lineTo(b.dx + w * .05, b.dy + w * .08)
      ..lineTo(b.dx - w * .05, b.dy + w * .08)
      ..close();
    canvas.drawPath(
      body,
      fill..color = _hurt > 0 ? Colors.red : const Color(0xFFB9793F),
    );
    _text(
      canvas,
      '♥' * (care * 4).ceil(),
      Offset(w * .14, h * .095),
      20,
      Colors.red,
    );
    _text(
      canvas,
      t(
        'Basılı tut: indir. Kaydır: yönlendir.',
        'Hold to lower. Slide to steer.',
      ),
      Offset(w * .5, h - 14),
      14,
      Colors.brown.shade900,
    );
  }

  void _text(Canvas c, String s, Offset center, double size, Color color) {
    final tp = TextPainter(
      text: TextSpan(
        text: s,
        style: TextStyle(
          fontSize: size,
          color: color,
          fontWeight: FontWeight.bold,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    tp.paint(c, center - Offset(tp.width / 2, tp.height / 2));
  }
}
