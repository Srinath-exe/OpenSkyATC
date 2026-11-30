// Choosing the airport, as the web's list does on a phone (src/app/start/AirportPicker.tsx, picker.module.css at
// max-width 760px): big city names grouped by region, and a wobbling drop at the foot of the screen with the airport's
// map in it. Tapping a name shows its map in the drop (the maps run past one another like a ticker as you move down the
// list); tapping it again flies through the drop until the map is the screen, and the shift set-up opens.

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';

import '../audio/sfx.dart';
import '../game/airports.dart';
import 'theme.dart';

const _groups = [
  ('North America', ['KSFO', 'KJFK']),
  ('Europe', ['LFPG']),
  ('Middle East', ['OMDB']),
  ('Asia Pacific', ['WSSS', 'RJTT']),
];
const _bg = Color(0xFF07090C), _mapBg = Color(0xFF10151B), _or = Color(0xFFFF8A3C);
const _ink = Color(0xFFE9EDF2), _ink2 = Color(0xBDE9EDF2), _ink3 = Color(0x80E9EDF2), _hair = Color(0x1AFFFFFF), _hair2 = Color(0x10FFFFFF);

/// Opens the picker; the airport chosen, or null when backed out of.
Future<String?> pickAirport(BuildContext context, {String? current}) => Navigator.of(context).push<String>(PageRouteBuilder(
      opaque: true,
      transitionDuration: const Duration(milliseconds: 260),
      pageBuilder: (_, _, _) => AirportPicker(current: current),
      transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child),
    ));

// ── local time without a time-zone database: each field's standard offset and its summer-time rule ──
DateTime _nthSunday(int y, int m, int n) {
  var d = DateTime.utc(y, m, 1);
  while (d.weekday != DateTime.sunday) {
    d = d.add(const Duration(days: 1));
  }
  return d.add(Duration(days: 7 * (n - 1)));
}

DateTime _lastSunday(int y, int m) {
  var d = DateTime.utc(y, m + 1, 1).subtract(const Duration(days: 1));
  while (d.weekday != DateTime.sunday) {
    d = d.subtract(const Duration(days: 1));
  }
  return d;
}

String localTime(String icao, DateTime nowUtc) {
  final y = nowUtc.year;
  double off;
  switch (icao) {
    case 'KSFO' || 'KJFK':
      final std = icao == 'KSFO' ? -8.0 : -5.0;
      final on = _nthSunday(y, 3, 2).add(Duration(hours: (2 - std).round())), offAt = _nthSunday(y, 11, 1).add(Duration(hours: (2 - std - 1).round()));
      off = nowUtc.isAfter(on) && nowUtc.isBefore(offAt) ? std + 1 : std;
    case 'LFPG':
      final on = _lastSunday(y, 3).add(const Duration(hours: 1)), offAt = _lastSunday(y, 10).add(const Duration(hours: 1));
      off = nowUtc.isAfter(on) && nowUtc.isBefore(offAt) ? 2 : 1;
    case 'OMDB':
      off = 4;
    case 'WSSS':
      off = 8;
    case 'RJTT':
      off = 9;
    default:
      off = 0;
  }
  final t = nowUtc.add(Duration(minutes: (off * 60).round()));
  return '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';
}

class _Sp {
  double x = 0, v = 0;
  void step(double to, double w, double dt, [double z = 1]) {
    final d = dt / 2;
    for (var i = 0; i < 2; i++) {
      v += (w * w * (to - x) - 2 * z * w * v) * d;
      x += v * d;
    }
    if ((to - x).abs() < 0.0004 && v.abs() < 0.004) {
      x = to;
      v = 0;
    }
  }
}

double _clamp(double v, [double a = 0, double b = 1]) => v < a ? a : v > b ? b : v;
double _lerp(double a, double b, double t) => a + (b - a) * t;
double _sstep(double a, double b, double v) {
  final t = _clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/// The drop's half sizes on a phone, and how far back the map stands behind it (the web's dropSize for W <= 760).
({double rx, double ry, double s0}) _dropSize(Size s) => (rx: s.width * 0.43, ry: s.height * 0.17, s0: 0.82);

class AirportPicker extends StatefulWidget {
  const AirportPicker({super.key, this.current});
  final String? current;
  @override
  State<AirportPicker> createState() => _AirportPickerState();
}

class _AirportPickerState extends State<AirportPicker> with SingleTickerProviderStateMixin {
  late final List<AirportInfo> _rows = [for (final (_, list) in _groups) ...kAirports.where((a) => list.contains(a.icao))];
  late final Ticker _ticker = createTicker(_tick);
  final _maps = <String, PickMap?>{};
  int _hot = -1, _open = -1, _lead = -1;
  final _c = _Sp(), _g = _Sp(), _k = _Sp();
  double _t = 0, _wob = 0, _last = 0;
  bool _done = false;
  Timer? _clock;
  DateTime _now = DateTime.now().toUtc();

  @override
  void initState() {
    super.initState();
    for (final a in _rows) {
      unawaited(PickMap.load(a.icao).then((m) {
        if (mounted) setState(() => _maps[a.icao] = m);
      }));
    }
    _clock = Timer.periodic(const Duration(seconds: 15), (_) => setState(() => _now = DateTime.now().toUtc()));
    // the airport of the last shift is shown from the start, as if just tapped
    final i = _rows.indexWhere((a) => a.icao == widget.current);
    if (i >= 0) {
      _hot = _lead = i;
      _c.x = i.toDouble();
    }
    _ticker.start();
  }

  @override
  void dispose() {
    _ticker.dispose();
    _clock?.cancel();
    super.dispose();
  }

  void _tick(Duration d) {
    final now = d.inMicroseconds / 1e6, dt = math.min(0.04, _last == 0 ? 0.016 : now - _last);
    _last = now;
    _t = now;
    final on = _open >= 0 ? _open : _hot;
    if (on >= 0 && on != _lead) {
      _lead = on;
      _wob = 1;
    }
    _wob *= math.exp(-dt * 2.2);
    _g.step(_hot >= 0 ? 1 : 0, 8.5, dt, 0.66);
    if (_lead >= 0) _c.step(_lead.toDouble(), 7, dt);
    _k.step(_open >= 0 ? 1 : 0, 4.8, dt);
    if (_open >= 0 && _k.x > 0.998 && !_done) {
      _done = true;
      _ticker.stop();
      Navigator.of(context).pop(_rows[_open].icao);
      return;
    }
    setState(() {});
  }

  void _tap(int i) {
    if (_open >= 0) return;
    if (_hot != i) {
      HapticFeedback.selectionClick();
      Sfx.I.ui('tap');
      setState(() => _hot = i);
      return;
    }
    // the second tap takes it
    HapticFeedback.lightImpact();
    Sfx.I.ui('open');
    setState(() => _open = i);
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context), pad = MediaQuery.paddingOf(context);
    final W = size.width, H = size.height, D = _dropSize(size);
    final k = _clamp(_k.x), zm = 1 / D.s0, z = math.pow(zm, k).toDouble(), f = (z - 1) / (zm - 1), sc = D.s0 * z;
    final x0 = W / 2, y0 = H - D.ry - 58 - pad.bottom;
    final cx = _lerp(x0, W / 2, f), cy = _lerp(y0, H / 2, f), zn = math.pow(z, 3).toDouble(), full = math.sqrt(W * W + H * H) / 2 * 1.12;
    final g = math.max(0.0, _lerp(_g.x, 1, _sstep(0, 0.35, k)));
    final rx = D.rx * math.pow(full / D.rx, k) * g, ry = D.ry * math.pow(full / D.ry, k) * g;
    final shown = _lead >= 0 && rx > 3;
    final drop = _Drop(cx: cx, cy: cy, rx: rx, ry: ry, t: _t, amp: 1 - k, wob: _wob);

    var lastGroup = '';
    final list = <Widget>[];
    for (var i = 0; i < _rows.length; i++) {
      final a = _rows[i], grp = _groups.firstWhere((g) => g.$2.contains(a.icao)).$1;
      if (grp != lastGroup) {
        lastGroup = grp;
        list.add(Padding(
          padding: EdgeInsets.only(top: list.isEmpty ? 4 : H * 0.012, bottom: H * 0.006),
          child: Align(
            alignment: Alignment.centerLeft,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(color: const Color(0xFF141A21), borderRadius: BorderRadius.circular(8), border: Border.all(color: _hair)),
              child: Text(grp, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12, fontWeight: FontWeight.w600, color: _ink2, height: 1)),
            ),
          ),
        ));
      }
      final hot = _hot == i, dim = _hot >= 0 && !hot;
      list.add(Semantics(
        button: true,
        selected: hot,
        label: '${a.city}, ${a.name} (${a.icao})',
        excludeSemantics: true,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => _tap(i),
          child: AnimatedOpacity(
            duration: const Duration(milliseconds: 300),
            opacity: dim ? 0.5 : 1,
            child: Container(
              decoration: const BoxDecoration(border: Border(top: BorderSide(color: _hair2))),
              padding: EdgeInsets.only(top: H * 0.004 + 4, bottom: H * 0.006 + 4),
              child: Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
                Expanded(
                  child: AnimatedSlide(
                    duration: const Duration(milliseconds: 500),
                    curve: const Cubic(0.16, 1, 0.3, 1),
                    offset: Offset(hot ? 0.05 : 0, 0),
                    child: AnimatedDefaultTextStyle(
                      duration: const Duration(milliseconds: 300),
                      style: TextStyle(fontFamily: AtcFonts.sans, fontSize: _clamp(H * 0.033, 20, 34), fontWeight: FontWeight.w700, letterSpacing: -0.9, height: 1.05, color: hot ? _or : _ink),
                      child: Text(a.city, maxLines: 1, overflow: TextOverflow.ellipsis),
                    ),
                  ),
                ),
                const SizedBox(width: 16),
                Text(a.iata, style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 12, fontWeight: FontWeight.w700, color: hot ? _ink : _ink2, fontFeatures: const [FontFeature.tabularFigures()])),
                const SizedBox(width: 12),
                Text('${localTime(a.icao, _now)} local', style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12, fontWeight: FontWeight.w500, color: _ink3, fontFeatures: [FontFeature.tabularFigures()])),
              ]),
            ),
          ),
        ),
      ));
    }

    // the room: the title and the names, which the flight zooms past
    final room = Padding(
      padding: EdgeInsets.fromLTRB(16, pad.top + 12, 16, H * 0.34 + 74 + pad.bottom),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          IconButton(onPressed: () => Navigator.of(context).maybePop(), icon: const Icon(Icons.arrow_back_rounded, color: _ink2), tooltip: 'Back'),
          const SizedBox(width: 2),
          const Text('Choose an airport', style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 22, fontWeight: FontWeight.w700, letterSpacing: -0.4, color: _ink, height: 1.1)),
        ]),
        const SizedBox(height: 10),
        Expanded(child: ListView(padding: EdgeInsets.zero, children: list)),
      ]),
    );

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light.copyWith(statusBarColor: Colors.transparent),
      child: Scaffold(
        backgroundColor: _bg,
        body: Stack(children: [
          Positioned.fill(
            child: IgnorePointer(
              ignoring: _open >= 0,
              child: Opacity(
                opacity: 1 - _sstep(0.35, 0.8, k),
                child: Transform(
                  transform: k > 0 ? (Matrix4.identity()..translateByDouble(cx - x0 * zn, cy - y0 * zn, 0, 1)..scaleByDouble(zn, zn, 1, 1)) : Matrix4.identity(),
                  child: room,
                ),
              ),
            ),
          ),
          if (shown)
            Positioned.fill(
              child: IgnorePointer(
                child: CustomPaint(
                  painter: _DropPainter(
                    drop: drop,
                    rows: _rows,
                    maps: _maps,
                    c: _c.x,
                    lead: _lead,
                    sc: sc,
                    capOpacity: 1 - _sstep(0.05, 0.4, k),
                    rim: _clamp(_g.x + k) * (1 - _sstep(0.75, 1, k)),
                  ),
                ),
              ),
            ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 16 + pad.bottom,
            child: IgnorePointer(
              child: Opacity(
                opacity: 1 - _sstep(0, 0.3, k),
                child: Text(_hot >= 0 ? 'Tap ${_rows[_hot].city} again to choose' : 'Tap an airport to see it, tap again to choose', textAlign: TextAlign.center, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, fontWeight: FontWeight.w500, color: _ink3)),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

class _Drop {
  const _Drop({required this.cx, required this.cy, required this.rx, required this.ry, required this.t, required this.amp, required this.wob});
  final double cx, cy, rx, ry, t, amp, wob;

  /// A wobbling rounded oval (the web's blob(): 1 = oval, 0 = rectangle, at 0.62).
  Path path() {
    const m = 64;
    double sq(double v) => v.sign * math.pow(v.abs(), 0.62);
    final pts = <Offset>[];
    for (var n = 0; n < m; n++) {
      final th = n / m * math.pi * 2;
      final k = 1 + amp * ((0.014 + wob * 0.03) * math.sin(2 * th + t * 1.9) + (0.01 + wob * 0.025) * math.sin(3 * th - t * 2.4) + 0.006 * math.sin(5 * th + t * 3.1));
      pts.add(Offset(cx + sq(math.cos(th)) * rx * k, cy + sq(math.sin(th)) * ry * k));
    }
    Offset mid(Offset a, Offset b) => (a + b) / 2;
    final p0 = mid(pts[m - 1], pts[0]);
    final out = Path()..moveTo(p0.dx, p0.dy);
    for (var n = 0; n < m; n++) {
      final q = mid(pts[n], pts[(n + 1) % m]);
      out.quadraticBezierTo(pts[n].dx, pts[n].dy, q.dx, q.dy);
    }
    return out..close();
  }
}

class _DropPainter extends CustomPainter {
  _DropPainter({required this.drop, required this.rows, required this.maps, required this.c, required this.lead, required this.sc, required this.capOpacity, required this.rim});
  final _Drop drop;
  final List<AirportInfo> rows;
  final Map<String, PickMap?> maps;
  final double c, sc, capOpacity, rim;
  final int lead;

  @override
  void paint(Canvas canvas, Size size) {
    final W = size.width, H = size.height, path = drop.path();
    canvas.save();
    canvas.clipPath(path);
    canvas.drawRect(Offset.zero & size, Paint()..color = _mapBg);
    // every airport's screen, stacked one under the next: the drop shows the one the list points at, and slides
    for (var i = 0; i < rows.length; i++) {
      final d = i - c;
      if (d.abs() > 1.2) continue;
      final ox = drop.cx - W * sc / 2, oy = drop.cy - H * sc / 2 + d * H * 1.04 * sc;
      canvas.save();
      canvas.translate(ox, oy);
      canvas.scale(sc);
      canvas.clipRect(Offset.zero & size);
      paintPickScreen(canvas, size, rows[i], maps[rows[i].icao], capOpacity);
      canvas.restore();
    }
    canvas.restore();
    if (rim > 0.001) {
      canvas.drawPath(path, Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 7
        ..color = const Color(0xFF2C3540).withValues(alpha: rim));
    }
  }

  @override
  bool shouldRepaint(_DropPainter o) => true;
}

/// One airport's screen as the drop opens on to it (the web's drawPickMap): north up, fitted to the runways and the
/// buildings between them, the name under it.
void paintPickScreen(Canvas c, Size size, AirportInfo a, PickMap? map, double capOpacity) {
  final W = size.width, H = size.height, D = _dropSize(size);
  c.drawRect(Offset.zero & size, Paint()..color = _mapBg);
  if (map == null || map.rw.isEmpty) return;
  final bw = 2 * D.rx / D.s0 * 0.9, bh = 2 * D.ry / D.s0 * 0.76, bcy = H / 2 - D.ry / D.s0 * 0.1;
  var x0 = double.infinity, x1 = -double.infinity, y0 = double.infinity, y1 = -double.infinity;
  for (final r in map.rw) {
    for (var i = 0; i + 1 < r.length; i += 2) {
      x0 = math.min(x0, r[i]);
      x1 = math.max(x1, r[i]);
      y0 = math.min(y0, r[i + 1]);
      y1 = math.max(y1, r[i + 1]);
    }
  }
  final lim = [x0 - 350, x1 + 350, y0 - 350, y1 + 350];
  for (final q in map.bldg) {
    for (var i = 0; i + 1 < q.length; i += 2) {
      if (q[i] > lim[0] && q[i] < lim[1] && q[i + 1] > lim[2] && q[i + 1] < lim[3]) {
        x0 = math.min(x0, q[i]);
        x1 = math.max(x1, q[i]);
        y0 = math.min(y0, q[i + 1]);
        y1 = math.max(y1, q[i + 1]);
      }
    }
  }
  const pad = 24.0;
  final sc = math.min((bw - 2 * pad) / (x1 - x0), (bh - 2 * pad) / (y1 - y0)), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  Offset p(double x, double y) => Offset(W / 2 + (x - mx) * sc, bcy + (y - my) * sc);
  Path trace(List<double> a, bool close) {
    final out = Path();
    for (var i = 0; i + 1 < a.length; i += 2) {
      final q = p(a[i], a[i + 1]);
      i == 0 ? out.moveTo(q.dx, q.dy) : out.lineTo(q.dx, q.dy);
    }
    if (close) out.close();
    return out;
  }

  final apron = Path(), taxi = Path(), bldg = Path();
  for (final a in map.apron) {
    apron.addPath(trace(a, true), Offset.zero);
  }
  for (final a in map.taxi) {
    taxi.addPath(trace(a, false), Offset.zero);
  }
  for (final a in map.bldg) {
    bldg.addPath(trace(a, true), Offset.zero);
  }
  c.drawPath(apron, Paint()..color = const Color(0xFF1B222B));
  final line = Paint()
    ..style = PaintingStyle.stroke
    ..strokeJoin = StrokeJoin.round
    ..strokeCap = StrokeCap.round;
  c.drawPath(taxi, line..color = const Color(0xFF2B3540)..strokeWidth = math.max(3, 24 * sc));
  c.drawPath(taxi, line..color = const Color(0xFF5F9C7B)..strokeWidth = 1.1);
  c.drawPath(bldg, Paint()..color = const Color(0xFFE08A48));
  final rwW = math.max(6.0, 60 * sc);
  final ends = <(Offset, Offset)>[];
  for (final r in map.rw) {
    if (r.length < 4) continue;
    final a0 = p(r[0], r[1]), b0 = p(r[2], r[3]);
    ends.add((a0, b0));
    final rp = Paint()..strokeCap = StrokeCap.butt;
    c.drawLine(a0, b0, rp..color = _mapBg..strokeWidth = rwW + 4);
    c.drawLine(a0, b0, rp..color = const Color(0xFFEEF1F5)..strokeWidth = rwW);
    // the centreline, dashed
    final l = (b0 - a0).distance, u = (b0 - a0) / (l == 0 ? 1 : l);
    final dash = Paint()
      ..color = const Color(0xFF8B939E)
      ..strokeWidth = 1;
    for (var s = 12.0; s < l - 12; s += 16) {
      c.drawLine(a0 + u * s, a0 + u * math.min(s + 9, l - 12), dash);
    }
  }
  // the numbers last, over every runway
  final px = _clamp(W / 72, 13, 22);
  for (var j = 0; j < ends.length && j < map.rwn.length; j++) {
    final (a0, b0) = ends[j];
    final l = (b0 - a0).distance, u = (b0 - a0) / (l == 0 ? 1 : l), off = px * 1.15;
    for (final (name, q, s) in [(map.rwn[j][0], a0, -1.0), (map.rwn[j][1], b0, 1.0)]) {
      final at = q + u * off * s;
      _label(c, name, at, TextStyle(fontFamily: AtcFonts.mono, fontSize: px, fontWeight: FontWeight.w600, color: Colors.white), outline: _mapBg);
    }
  }
  if (capOpacity > 0.01) {
    final capY = H / 2 + D.ry / D.s0 * 0.8;
    final tp = TextPainter(
      text: TextSpan(text: '${a.name}, ${a.iata}', style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 15, fontWeight: FontWeight.w600, color: _ink.withValues(alpha: capOpacity))),
      textDirection: TextDirection.ltr,
    )..layout();
    final r = RRect.fromRectAndRadius(Rect.fromCenter(center: Offset(W / 2, capY), width: tp.width + 27, height: tp.height + 13), const Radius.circular(10));
    c.drawRRect(r, Paint()..color = const Color(0xFF1D242D).withValues(alpha: capOpacity));
    tp.paint(c, Offset(W / 2 - tp.width / 2, capY - tp.height / 2));
  }
}

void _label(Canvas c, String t, Offset at, TextStyle st, {required Color outline}) {
  final stroke = TextPainter(
    text: TextSpan(text: t, style: st.copyWith(foreground: Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5
      ..strokeJoin = StrokeJoin.round
      ..color = outline)),
    textDirection: TextDirection.ltr,
  )..layout();
  final fill = TextPainter(text: TextSpan(text: t, style: st), textDirection: TextDirection.ltr)..layout();
  final o = at - Offset(fill.width / 2, fill.height / 2);
  stroke.paint(c, o);
  fill.paint(c, o);
}
