import 'dart:math';

import 'package:material_ui/material_ui.dart';

import 'core/app_state.dart';
import 'serve/engine.dart';

/// Original vector art, drawn in code.
class DrinkArt extends StatelessWidget {
  const DrinkArt(this.drink, this.coffee, {super.key, this.size = 56});
  final Drink drink;
  final bool coffee;
  final double size;
  @override
  Widget build(BuildContext context) => Semantics(
    label: 'drink ${drink.strength}',
    child: CustomPaint(
      size: Size(size, size * 1.25),
      painter: _DrinkPainter(drink, coffee),
    ),
  );
}

class _DrinkPainter extends CustomPainter {
  _DrinkPainter(this.d, this.coffee)
    : s = d.strength,
      w = d.water,
      x = d.extra,
      i = d.ice;
  final Drink d;
  final bool coffee, w, i;
  final int s, x;

  @override
  void paint(Canvas c, Size z) {
    final W = z.width, H = z.height * .82;
    final glass = Path();
    if (coffee) {
      glass
        ..moveTo(W * .18, H * .08)
        ..lineTo(W * .82, H * .08)
        ..lineTo(W * .72, H)
        ..lineTo(W * .28, H)
        ..close();
    } else {
      // tulip-shaped tea glass
      glass
        ..moveTo(W * .2, H * .06)
        ..cubicTo(W * .42, H * .4, W * .42, H * .5, W * .24, H * .78)
        ..quadraticBezierTo(W * .2, H, W * .5, H)
        ..quadraticBezierTo(W * .8, H, W * .76, H * .78)
        ..cubicTo(W * .58, H * .5, W * .58, H * .4, W * .8, H * .06)
        ..close();
    }
    c.save();
    c.clipPath(glass);
    c.drawPaint(Paint()..color = Colors.white);
    if (s > 0) {
      final tea = [
        const Color(0xFFF2A65A),
        const Color(0xFFCC5A1E),
        const Color(0xFF7E2108),
      ];
      final brew = [
        const Color(0xFFD7B48C),
        const Color(0xFFA8744C),
        const Color(0xFF5B341C),
      ];
      final color = (coffee ? brew : tea)[s - 1];
      final level = w ? .2 : 1 - .16 * s;
      c.drawRect(Rect.fromLTRB(0, H * level, W, H), Paint()..color = color);
    }
    if (i) {
      for (final o in [
        const Offset(.35, .3),
        const Offset(.52, .45),
        const Offset(.4, .6),
      ]) {
        c.drawRect(
          Rect.fromLTWH(W * o.dx, H * o.dy, W * .16, W * .16),
          Paint()..color = Colors.white.withValues(alpha: .65),
        );
      }
    }
    c.restore();
    c.drawPath(
      glass,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..color = const Color(0xFF455A64),
    );
    if (!coffee) {
      c.drawOval(
        Rect.fromLTWH(W * .08, H * .96, W * .84, H * .14),
        Paint()..color = const Color(0xFFC62828),
      );
    }
    for (var k = 0; k < x; k++) {
      c.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(W * (.02 + k * .26), z.height * .84, W * .16, W * .16),
          const Radius.circular(3),
        ),
        Paint()
          ..color = coffee ? const Color(0xFFFFB300) : const Color(0xFF90A4AE),
      );
    }
  }

  // Drink is mutated in place, so compare snapshots.
  @override
  bool shouldRepaint(_DrinkPainter o) =>
      o.s != s || o.w != w || o.x != x || o.i != i;
}

class Face extends StatelessWidget {
  const Face(this.kind, this.mood, {super.key, this.size = 54});
  final int kind;
  final double mood, size;
  @override
  Widget build(BuildContext context) =>
      CustomPaint(size: Size.square(size), painter: _FacePainter(kind, mood));
}

class _FacePainter extends CustomPainter {
  _FacePainter(this.kind, this.mood);
  final int kind;
  final double mood;
  @override
  void paint(Canvas c, Size z) {
    final r = z.width / 2, o = Offset(r, r);
    const skin = [
      0xFFF1C9A5,
      0xFFD9A06B,
      0xFFA96F44,
      0xFFF4D5B8,
      0xFF8D5A38,
      0xFFE5B48A,
    ];
    const hair = [
      0xFF3E2723,
      0xFF212121,
      0xFF9E9E9E,
      0xFFB5651D,
      0xFF4E342E,
      0xFFE0C068,
    ];
    c.drawCircle(o, r, Paint()..color = Color(skin[kind % 6]));
    c.drawArc(
      Rect.fromCircle(center: o, radius: r),
      pi * 1.05,
      pi * .9,
      false,
      Paint()..color = Color(hair[kind % 6]),
    );
    final ink = Paint()
      ..color = Colors.black87
      ..strokeWidth = 2
      ..style = PaintingStyle.stroke;
    final dot = Paint()..color = Colors.black87;
    c.drawCircle(Offset(r * .65, r * 1.12), 3, dot);
    c.drawCircle(Offset(r * 1.35, r * 1.12), 3, dot);
    final curve = (mood - .45) * r * .7;
    c.drawPath(
      Path()
        ..moveTo(r * .65, r * 1.45)
        ..quadraticBezierTo(r, r * 1.45 + curve, r * 1.35, r * 1.45),
      ink,
    );
    if (kind.isOdd) {
      // moustache or glasses for variety
      c.drawCircle(Offset(r * .65, r * 1.12), r * .2, ink);
      c.drawCircle(Offset(r * 1.35, r * 1.12), r * .2, ink);
    }
  }

  @override
  bool shouldRepaint(_FacePainter o) => o.mood != mood || o.kind != kind;
}

/// Food for the merge board: one shape per chain and tier.
const foodNames = {
  'bread': [
    ('Un', 'Flour'),
    ('Hamur', 'Dough'),
    ('Ekmek', 'Bread'),
    ('Simit', 'Bagel'),
    ('Börek', 'Pie'),
  ],
  'veg': [
    ('Domates', 'Tomato'),
    ('Salata', 'Salad'),
    ('Çorba', 'Soup'),
    ('Güveç', 'Stew'),
    ('Ziyafet', 'Feast'),
  ],
  'sweet': [
    ('Şeker', 'Sugar'),
    ('Krema', 'Cream'),
    ('Kurabiye', 'Cookie'),
    ('Sütlaç', 'Pudding'),
    ('Pasta', 'Cake'),
  ],
};

const _icons = {
  'bread': ['🌾', '🥣', '🍞', '🥯', '🥧'],
  'veg': ['🍅', '🥗', '🍲', '🥘', '🍱'],
  'sweet': ['🍬', '🥛', '🍪', '🍮', '🎂'],
};

class Food extends StatelessWidget {
  const Food(this.id, {super.key, this.size = 44});
  final String id;
  final double size;
  @override
  Widget build(BuildContext context) {
    final chain = id.split(':').first, tier = int.parse(id.split(':').last);
    final color = {
      'bread': Colors.amber,
      'veg': Colors.lightGreen,
      'sweet': Colors.pink,
    }[chain]!;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: color.shade100,
        shape: BoxShape.circle,
        border: Border.all(color: color.shade700, width: 1.0 + tier * .6),
      ),
      child: Stack(
        children: [
          Center(
            child: Text(
              _icons[chain]![tier - 1],
              style: TextStyle(fontSize: size * .5),
            ),
          ),
          Positioned(
            right: 2,
            bottom: 0,
            child: Text(
              '$tier',
              style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
    );
  }
}

/// The stand on the home screen.
class Logo extends StatelessWidget {
  const Logo(this.game, {super.key});
  final GameId game;
  @override
  Widget build(BuildContext context) => switch (game) {
    GameId.cay => DrinkArt(Drink(2, true), false, size: 110),
    GameId.coffee => DrinkArt(Drink(2, true, 2, true), true, size: 110),
    GameId.basket => const Text('🧺', style: TextStyle(fontSize: 100)),
  };
}
