import 'dart:async';

import 'package:flame/game.dart';
import 'package:material_ui/material_ui.dart';

import '../art.dart';
import '../core/app_state.dart';
import '../core/audio.dart';
import '../core/l10n.dart';
import 'drop_game.dart';
import 'merge.dart';

String foodName(String id) {
  final n = foodNames[chainOf(id)]![tierOf(id) - 1];
  return t(n.$1, n.$2);
}

const neighbours = ['Ayşe', 'Mr. Lee', 'Hasan', 'Maria', 'Zeynep', 'Sam'];

class BasketScreen extends StatefulWidget {
  const BasketScreen(this.state, {super.key});
  final AppState state;
  @override
  State<BasketScreen> createState() => _BasketScreenState();
}

class _BasketScreenState extends State<BasketScreen> {
  late final MergeGame game;
  Timer? _timer;
  int? selected;

  @override
  void initState() {
    super.initState();
    game = MergeGame(widget.state.data);
    _timer = Timer.periodic(
      const Duration(seconds: 1),
      (_) => setState(game.regen),
    );
    if (!widget.state.data.tutorialSeen) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _help());
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _save() {
    setState(() {});
    widget.state.save();
  }

  Future<void> _help() async {
    await showDialog<void>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('Nasıl oynanır?', 'How to play')),
        content: Text(
          t(
            '1. Kilerden malzeme al.\n2. Aynıları sürükleyip birleştir.\n3. Komşu siparişini hazırla.\n4. Sepetle balkondan indir.',
            '1. Take items from the pantry.\n2. Drag equal items to merge.\n3. Make a neighbour\'s order.\n4. Lower it in the basket.',
          ),
        ),
        actions: [
          FilledButton(
            key: const Key('start'),
            onPressed: () => Navigator.pop(c),
            child: Text(t('Başla', 'Start')),
          ),
        ],
      ),
    );
    widget.state.data.tutorialSeen = true;
    widget.state.save();
  }

  Future<void> _deliver(int order) async {
    if (!game.canDeliver(order)) return;
    final care = await Navigator.of(context)
        .push<double>(MaterialPageRoute(builder: (_) => const DropPage()));
    if (care == null || !mounted) return; // left early: nothing is consumed
    final coins = game.complete(order, care);
    Audio.play(Sfx.win);
    _save();
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text('+$coins 🪙  +8 ⚡')));
  }

  @override
  Widget build(BuildContext context) {
    final d = game.d;
    final maxed = d.renovation >= renovationCost.length;
    return Scaffold(
      appBar: AppBar(
        title: Text('⚡${d.energy}  🪙${d.coins}'),
        actions: [
          IconButton(icon: const Icon(Icons.help_outline), onPressed: _help),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            SizedBox(
              height: 118,
              child: Row(
                children: [
                  for (var i = 0; i < d.orders.length; i++)
                    Expanded(
                      child: Card(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              neighbours[(d.delivered + i) % neighbours.length],
                              style: const TextStyle(fontSize: 11),
                            ),
                            Food(d.orders[i], size: 36),
                            Text(
                              foodName(d.orders[i]),
                              style: const TextStyle(fontSize: 11),
                            ),
                            game.canDeliver(i)
                                ? SizedBox(
                                    height: 30,
                                    child: FilledButton(
                                      key: Key('send$i'),
                                      onPressed: () => _deliver(i),
                                      child: Text(t('Yolla', 'Send')),
                                    ),
                                  )
                                : Text(
                                    '2× ${foodName(item(chainOf(d.orders[i]), tierOf(d.orders[i]) - 1))}',
                                    style: const TextStyle(fontSize: 11),
                                  ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
            ListTile(
              dense: true,
              title: Text(
                t(
                  'Apartman ${d.renovation}/${renovationCost.length}',
                  'Building ${d.renovation}/${renovationCost.length}',
                ),
              ),
              subtitle: Text(
                '${'🪴' * d.renovation}${'▫️' * (renovationCost.length - d.renovation)}',
              ),
              trailing: FilledButton.tonal(
                onPressed: maxed || d.coins < renovationCost[d.renovation]
                    ? null
                    : () {
                        game.renovate();
                        Audio.play(Sfx.coin);
                        _save();
                      },
                child: Text(maxed ? '✓' : '🪙${renovationCost[d.renovation]}'),
              ),
            ),
            Expanded(
              child: Center(
                child: AspectRatio(
                  aspectRatio: cols / rows,
                  child: GridView.builder(
                    physics: const NeverScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(8),
                    gridDelegate:
                        const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: cols,
                        ),
                    itemCount: cols * rows,
                    itemBuilder: (_, i) => _cell(i),
                  ),
                ),
              ),
            ),
            if (selected != null && d.board[selected!] != null)
              TextButton(
                onPressed: () {
                  game.sell(selected!);
                  selected = null;
                  Audio.play(Sfx.coin);
                  _save();
                },
                child: Text(
                  t(
                    'Sat: ${foodName(d.board[selected!]!)}',
                    'Sell: ${foodName(d.board[selected!]!)}',
                  ),
                ),
              ),
            Padding(
              padding: const EdgeInsets.all(8),
              child: Row(
                children: [
                  for (final (chain, icon, tr, en) in const [
                    ('bread', '🌾', 'Tahıl', 'Grain'),
                    ('veg', '🍅', 'Sebze', 'Veg'),
                    ('sweet', '🍬', 'Tatlı', 'Sweet'),
                  ])
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 3),
                        child: FilledButton(
                          key: Key('spawn_$chain'),
                          onPressed: () {
                            Audio.play(game.spawn(chain) ? Sfx.tap : Sfx.bad);
                            _save();
                          },
                          child: Text('$icon ${t(tr, en)}'),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _cell(int i) {
    final id = game.d.board[i];
    return DragTarget<int>(
      key: Key('cell$i'),
      onAcceptWithDetails: (x) {
        final merged = game.drop(x.data, i);
        selected = null;
        Audio.play(merged ? Sfx.coin : Sfx.tap);
        _save();
      },
      builder: (_, over, __) => GestureDetector(
        onTap: () => setState(() => selected = id == null ? null : i),
        child: Container(
          margin: const EdgeInsets.all(2),
          decoration: BoxDecoration(
            color: over.isNotEmpty
                ? Colors.amber.shade100
                : Colors.brown.shade50,
            borderRadius: BorderRadius.circular(8),
            border: selected == i ? Border.all(width: 2) : null,
          ),
          child: id == null
              ? null
              : LayoutBuilder(
                  builder: (_, box) => Draggable<int>(
                    data: i,
                    feedback: Material(
                      color: Colors.transparent,
                      child: Food(id, size: box.maxWidth),
                    ),
                    childWhenDragging: const SizedBox(),
                    child: Center(child: Food(id, size: box.maxWidth * .9)),
                  ),
                ),
        ),
      ),
    );
  }
}

class DropPage extends StatefulWidget {
  const DropPage({super.key});
  @override
  State<DropPage> createState() => _DropPageState();
}

class _DropPageState extends State<DropPage> {
  late final DropGame game = DropGame((care) {
    // Called from the game loop: leave after the frame.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) Navigator.pop(context, care);
    });
  });

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(t('Sepeti indir', 'Lower the basket'))),
    body: SafeArea(child: GameWidget(game: game)),
  );
}
