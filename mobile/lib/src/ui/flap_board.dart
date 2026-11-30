// The split-flap departures board shown once as the app opens, over the landing: the same board as the web's loading screen
// (src/app/landing/FlapLoader.tsx). The top row flips to OPENATC, the status row walks through the load and flips to
// CLEARED TO PLAY once the game is ready, then the board lifts away. Each cell is a real split flap: the old
// character's top half falls, the new one's bottom half lands, characters advance in drum order.

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';

const _drum = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const _top = 'OPENATC', _w2 = 15;
const _status = ['LOADING MAP', 'BUILDING FIELD', 'PLACING TRAFFIC', 'TUNING RADIO'];
const _done = 'CLEARED TO PLAY';
const _amber = Color(0xFFF5933F), _green = Color(0xFF5CFFB0);

String _pad(String t, int n) => (' ' * ((n - t.length) ~/ 2) + t).padRight(n);

class _Cell {
  String cur = ' ', prev = ' ', goal = ' ';
  double next = 0, flipAt = -1; // ms
}

class FlapBoard extends StatefulWidget {
  const FlapBoard({super.key, required this.ready, this.error, this.onGone});
  final bool ready;
  final String? error;

  /// Called once the board has lifted away.
  final VoidCallback? onGone;
  @override
  State<FlapBoard> createState() => _FlapBoardState();
}

class _FlapBoardState extends State<FlapBoard> with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_tick);
  final _rng = math.Random();
  final _row1 = List.generate(_top.length, (_) => _Cell()), _row2 = List.generate(_w2, (_) => _Cell());
  double _now = 0, _readyAt = -1, _settledAt = -1, _outAt = -1, _shown = 0;
  bool _gone = false;
  static const _flipMs = 96.0;

  @override
  void initState() {
    super.initState();
    _setGoal(_row1, _top, 150);
    _ticker.start();
  }

  @override
  void dispose() {
    _ticker.dispose();
    super.dispose();
  }

  void _setGoal(List<_Cell> row, String text, double t) {
    for (var i = 0; i < row.length; i++) {
      final g = i < text.length ? text[i] : ' ';
      if (row[i].goal != g) {
        row[i].goal = g;
        row[i].next = math.max(row[i].next, t + i * 28 + _rng.nextDouble() * 40);
      }
    }
  }

  void _flip(_Cell c) {
    const n = _drum.length;
    final fi = _drum.indexOf(c.cur), gi = _drum.indexOf(c.goal), dist = ((gi - fi) % n + n) % n;
    c.prev = c.cur;
    c.cur = _drum[dist > 5 ? ((gi - 4 - _rng.nextInt(2)) % n + n) % n : (fi + 1) % n];
    c.flipAt = _now;
  }

  void _tick(Duration d) {
    _now = d.inMicroseconds / 1000;
    final ready = widget.ready;
    if (ready && _readyAt < 0 && _now > 900) {
      _readyAt = _now;
      _setGoal(_row2, _pad(_done, _w2), _now + 60);
    }
    // no real progress from the core: the status walks on time, and the bar eases towards 97% until ready
    final p = math.min(0.97, 1 - math.exp(-_now / 2600));
    if (_readyAt < 0) _setGoal(_row2, _pad(widget.error != null ? 'NO SIGNAL' : _status[math.min(3, (p * 4).floor())], _w2), _now + 250);
    _shown += ((_readyAt >= 0 ? 1.0 : math.max(_shown, p)) - _shown) * 0.12;
    var moving = false;
    for (final c in [..._row1, ..._row2]) {
      final busy = c.flipAt >= 0 && _now - c.flipAt < _flipMs;
      if (c.cur == c.goal && !busy) continue;
      moving = true;
      if (!busy && c.cur != c.goal && _now >= c.next) {
        _flip(c);
        c.next = _now + _flipMs + (_readyAt >= 0 ? 0 : 4 + _rng.nextDouble() * 10);
      }
    }
    if (_readyAt >= 0 && !moving && _settledAt < 0) _settledAt = _now;
    if (_outAt < 0 && _readyAt >= 0 && ((_settledAt >= 0 && _now - _settledAt > 650) || _now - _readyAt > 3200)) _outAt = _now;
    if (_outAt >= 0 && _now - _outAt > 750) {
      _ticker.stop();
      _gone = true;
      widget.onGone?.call();
    }
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    if (_gone) return const SizedBox.shrink();
    final w = MediaQuery.sizeOf(context).width;
    const gs = 4.0, gb = 7.0;
    final ws = ((math.min(w, 900) - 48 - 14 * gs) / 15).clamp(17.0, 46.0), hs = ws * 1.42;
    final wb = (15 * ws + 14 * gs - 6 * gb) / 7, hb = wb * 1.3;
    final done = _readyAt >= 0;
    final out = _outAt >= 0 ? ((_now - _outAt) / 700).clamp(0.0, 1.0) : 0.0;
    final e = Curves.easeInOut.transform(out);
    final label = TextStyle(fontFamily: 'DMMono', fontSize: (ws * 0.36).clamp(9.0, 13.0), letterSpacing: 2, color: const Color(0x73F3EFE6), height: 1);
    Widget row(List<_Cell> cells, double cw, double ch, double gap, Color ink, FontWeight fw, double fs) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (var i = 0; i < cells.length; i++) ...[
              if (i > 0) SizedBox(width: gap),
              _FlapCell(cell: cells[i], now: _now, flipMs: _flipMs, w: cw, h: ch, style: TextStyle(fontFamily: 'DMMono', fontSize: fs, fontWeight: fw, color: ink, height: 1)),
            ],
          ],
        );
    final blink = done || (_now ~/ 550).isEven;
    return IgnorePointer(
      ignoring: _outAt >= 0,
      child: Opacity(
        opacity: 1 - e,
        child: Container(
          decoration: const BoxDecoration(
            color: Color(0xFF07080B),
            gradient: RadialGradient(center: Alignment(0, -0.04), radius: 0.75, colors: [Color(0x12F5933F), Color(0xFF07080B)]),
          ),
          alignment: Alignment.center,
          child: Transform.translate(
            offset: Offset(0, -14 * e),
            child: Transform.scale(
              scale: 1 + 0.02 * e,
              child: Container(
                padding: EdgeInsets.symmetric(vertical: ws * 0.9, horizontal: ws * 0.8),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(ws * 0.5),
                  gradient: const LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xFF111216), Color(0xFF0B0C0F)]),
                  border: Border.all(color: const Color(0x0FFFFFFF)),
                  boxShadow: const [BoxShadow(color: Color(0xE6000000), offset: Offset(0, 40), blurRadius: 120, spreadRadius: -30)],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                      Text('DEPARTURES', style: label.copyWith(color: _amber)),
                      Container(
                        width: 7,
                        height: 7,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: (done ? _green : _amber).withValues(alpha: blink ? 1 : 0.25),
                          boxShadow: [BoxShadow(color: (done ? _green : _amber).withValues(alpha: 0.8), blurRadius: 10)],
                        ),
                      ),
                    ]),
                    SizedBox(height: ws * 0.1 + ws * 0.42),
                    Center(child: row(_row1, wb, hb, gb, const Color(0xFFF3EFE6), FontWeight.w700, hb * 0.66)),
                    SizedBox(height: ws * 0.42 + ws * 0.25),
                    Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                      Text('STATUS', style: label),
                      Text.rich(TextSpan(children: [
                        TextSpan(text: '${(_shown * 100).round()}', style: label.copyWith(color: const Color(0xE6F3EFE6), letterSpacing: 0.5, fontWeight: FontWeight.w600)),
                        const TextSpan(text: '%'),
                      ]), style: label),
                    ]),
                    SizedBox(height: ws * 0.42),
                    Center(child: row(_row2, ws, hs, gs, done ? const Color(0xFF6DFFB8) : const Color(0xFFFFCF8A), FontWeight.w600, hs * 0.62)),
                    SizedBox(height: ws * 0.42),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(1),
                      child: Container(
                        height: 2,
                        color: const Color(0x14FFFFFF),
                        alignment: Alignment.centerLeft,
                        child: FractionallySizedBox(widthFactor: _shown.clamp(0.0, 1.0), child: Container(color: done ? _green : _amber)),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _FlapCell extends StatelessWidget {
  const _FlapCell({required this.cell, required this.now, required this.flipMs, required this.w, required this.h, required this.style});
  final _Cell cell;
  final double now, flipMs, w, h;
  final TextStyle style;

  Widget _half(String ch, bool top, {bool dim = false}) {
    final r = Radius.circular(w * 0.14);
    return ClipRRect(
      borderRadius: top ? BorderRadius.vertical(top: r) : BorderRadius.vertical(bottom: r),
      child: SizedBox(
        width: w,
        height: h / 2,
        child: DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: top ? const [Color(0xFF232328), Color(0xFF1B1B1F)] : const [Color(0xFF161619), Color(0xFF1C1C20)],
            ),
          ),
          child: OverflowBox(
            maxHeight: h,
            alignment: top ? Alignment.topCenter : Alignment.bottomCenter,
            child: SizedBox(
              height: h,
              child: Center(child: Text(ch, style: dim ? style.copyWith(color: style.color!.withValues(alpha: 0.82)) : style)),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = cell.flipAt < 0 ? 1.0 : ((now - cell.flipAt) / flipMs).clamp(0.0, 1.0);
    final on = t < 1;
    final first = t < 0.5; // the old top falls, then the new bottom lands
    final a = first ? -math.pi / 2 * Curves.easeIn.transform(t * 2) : math.pi / 2 * (1 - Curves.easeOutBack.transform((t - 0.5) * 2));
    return SizedBox(
      width: w,
      height: h,
      child: Stack(children: [
        Positioned(top: 0, child: _half(cell.cur, true, dim: on)),
        Positioned(bottom: 0, child: _half(first ? cell.prev : cell.cur, false)),
        if (on)
          Positioned(
            top: first ? 0 : h / 2,
            child: Transform(
              alignment: first ? Alignment.bottomCenter : Alignment.topCenter,
              transform: Matrix4.identity()
                ..setEntry(3, 2, 1 / 320)
                ..rotateX(a),
              child: _half(first ? cell.prev : cell.cur, first),
            ),
          ),
        Positioned(left: 0, right: 0, top: h / 2 - 0.5, child: Container(height: 1, color: const Color(0xD9000000))),
      ]),
    );
  }
}
