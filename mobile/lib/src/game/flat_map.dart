// The airport drawn by the app itself, for when Mapbox will not serve the map (a refused token, the usage limit, a
// bill, or no style at all: offline before the map was ever cached). Everything comes from the game's own data: the
// taxiway network and runways from the core (game.airport), aprons and buildings from the airport's pick map
// (assets/airports/ICAO.pick.json), and the traffic and routes from each frame. Flat, north up: pan, pinch, tap an
// aircraft to pick it, the same as the 3D map.

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../core/models.dart';
import '../ui/theme.dart';
import 'airports.dart';
import 'game_controller.dart';

const _bg = Color(0xFF10151B);

class FlatAirportMap extends StatefulWidget {
  const FlatAirportMap({super.key, required this.game, required this.reason, this.onTapAircraft, this.followId});
  final GameController game;
  final String reason;
  final void Function(int? id)? onTapAircraft;
  final int? followId;
  @override
  State<FlatAirportMap> createState() => FlatAirportMapState();
}

class _Geo {
  _Geo(this.lng0, this.lat0) : kx = 111320 * math.cos(lat0 * math.pi / 180);
  final double lng0, lat0, kx;
  Offset m(num lng, num lat) => Offset((lng - lng0) * kx, (lat0 - lat) * 110540);
}

class FlatAirportMapState extends State<FlatAirportMap> {
  StreamSubscription<SimFrame>? _sub;
  SimFrame? _f;
  _Geo? _geo;
  Path _taxi = Path(), _rwy = Path(), _apron = Path(), _bldg = Path();
  final List<(String, Offset)> _rwyLabels = [];
  final List<Offset> _holds = [];
  Rect _bounds = Rect.zero;
  // the view: screen = (metres - centre) * k + middle of the free area
  Offset _c = Offset.zero;
  double _k = 0.2;
  bool _fitted = false, _handled = false;
  Offset _startC = Offset.zero, _startFocal = Offset.zero;
  double _startK = 1;

  @override
  void initState() {
    super.initState();
    _f = widget.game.frame;
    _sub = widget.game.frames.listen((f) {
      if (!mounted) return;
      setState(() => _f = f);
      final id = widget.followId;
      if (id != null && !_handled) {
        final a = f.aircraft.where((x) => x.id == id).firstOrNull;
        if (a != null && _geo != null && a.onGround) _c = Offset.lerp(_c, _geo!.m(a.lng, a.lat), 0.15)!;
      }
    });
    _build();
  }

  @override
  void dispose() {
    _sub?.cancel();
    super.dispose();
  }

  Future<void> _build() async {
    final ap = widget.game.airport;
    final pick = await PickMap.load(widget.game.icao);
    if (!mounted || ap == null) return;
    final c = ap['center'];
    final geo = pick != null && pick.lng0 != null ? _Geo(pick.lng0!, pick.lat0!) : _Geo((c is List ? c[0] as num : 0).toDouble(), (c is List ? c[1] as num : 0).toDouble());
    List<dynamic> feats(String k) => ((ap[k] as Map?)?['features'] as List?) ?? const [];
    final taxi = Path(), rwy = Path();
    var b = Rect.zero;
    void grow(Offset p) => b = b == Rect.zero ? Rect.fromLTWH(p.dx, p.dy, 0, 0) : b.expandToInclude(Rect.fromLTWH(p.dx, p.dy, 0, 0));
    for (final f in feats('taxi')) {
      final cs = ((f as Map)['geometry'] as Map)['coordinates'] as List;
      for (var i = 0; i < cs.length; i++) {
        final p = geo.m((cs[i] as List)[0] as num, cs[i][1] as num);
        i == 0 ? taxi.moveTo(p.dx, p.dy) : taxi.lineTo(p.dx, p.dy);
        grow(p);
      }
    }
    for (final f in feats('rwyc')) {
      final cs = ((f as Map)['geometry'] as Map)['coordinates'] as List;
      final a = geo.m((cs[0] as List)[0] as num, cs[0][1] as num), z = geo.m((cs[1] as List)[0] as num, cs[1][1] as num);
      rwy
        ..moveTo(a.dx, a.dy)
        ..lineTo(z.dx, z.dy);
      grow(a);
      grow(z);
    }
    _rwyLabels.clear();
    for (final f in feats('rwyLabels')) {
      final g = (f as Map)['geometry'] as Map, p = g['coordinates'] as List;
      _rwyLabels.add(('${(f['properties'] as Map)['name']}', geo.m(p[0] as num, p[1] as num)));
    }
    _holds
      ..clear()
      ..addAll([for (final f in feats('holds')) geo.m((((f as Map)['geometry'] as Map)['coordinates'] as List)[0] as num, (f['geometry']['coordinates'] as List)[1] as num)]);
    final apron = Path(), bldg = Path();
    Path poly(List<double> a) {
      final p = Path();
      for (var i = 0; i + 1 < a.length; i += 2) {
        i == 0 ? p.moveTo(a[i], a[i + 1]) : p.lineTo(a[i], a[i + 1]);
      }
      return p..close();
    }

    if (pick != null && pick.lng0 != null) {
      for (final a in pick.apron) {
        apron.addPath(poly(a), Offset.zero);
      }
      for (final a in pick.bldg) {
        bldg.addPath(poly(a), Offset.zero);
      }
    }
    setState(() {
      _geo = geo;
      _taxi = taxi;
      _rwy = rwy;
      _apron = apron;
      _bldg = bldg;
      _bounds = b.inflate(300);
    });
  }

  /// The free part of the screen: above the board at the bottom, under the top bar.
  Rect _area(Size s) => Rect.fromLTRB(0, 110, s.width, s.height * 0.62);

  void _fit(Size s) {
    if (_fitted || _bounds == Rect.zero) return;
    final a = _area(s);
    _k = math.min(a.width / _bounds.width, a.height / _bounds.height);
    _c = _bounds.center;
    _fitted = true;
  }

  /// Where a point in metres lands on the screen.
  Offset _screen(Offset m, Size s) => (m - _c) * _k + _area(s).center;

  void _tap(Offset at, Size s) {
    final f = _f, geo = _geo;
    if (f == null || geo == null) return;
    SimAircraft? best;
    var bd = 30.0;
    for (final a in f.aircraft) {
      final d = (_screen(geo.m(a.lng, a.lat), s) - at).distance;
      if (d < bd) {
        bd = d;
        best = a;
      }
    }
    widget.onTapAircraft?.call(best?.id);
  }

  /// Back over the whole field (the 3D map's "airport" view).
  void home() => setState(() {
        _fitted = false;
        _handled = false;
      });

  @override
  Widget build(BuildContext context) => LayoutBuilder(builder: (context, box) {
        final s = box.biggest;
        _fit(s);
        return GestureDetector(
          behavior: HitTestBehavior.opaque,
          onScaleStart: (d) {
            _startC = _c;
            _startK = _k;
            _startFocal = d.localFocalPoint;
          },
          onScaleUpdate: (d) => setState(() {
            _handled = true;
            final a = _area(s).center;
            final k = (_startK * d.scale).clamp(0.02, 6.0);
            // the point under the fingers at the start stays under them
            final m0 = (_startFocal - a) / _startK + _startC;
            _k = k;
            _c = m0 - (d.localFocalPoint - a) / k;
          }),
          onTapUp: (d) => _tap(d.localPosition, s),
          onDoubleTapDown: (d) => setState(() {
            _handled = true;
            final a = _area(s).center, m0 = (d.localPosition - a) / _k + _c;
            _k = (_k * 1.8).clamp(0.02, 6.0);
            _c = m0 - (d.localPosition - a) / _k;
          }),
          child: Stack(children: [
            Positioned.fill(
              child: CustomPaint(
                painter: _FlatPainter(this, s),
                isComplex: true,
              ),
            ),
            Positioned(
              left: 12,
              right: 70,   // clear of the view buttons on the right
              top: MediaQuery.paddingOf(context).top + 64,
              child: IgnorePointer(
                child: Center(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                    decoration: BoxDecoration(color: const Color(0xE00C0E12), borderRadius: BorderRadius.circular(10), border: Border.all(color: const Color(0x1FFFFFFF))),
                    child: Text('${widget.reason}, so this is the game\'s own map.', textAlign: TextAlign.center, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, color: Color(0xDDF3EFE6))),
                  ),
                ),
              ),
            ),
          ]),
        );
      });
}

class _FlatPainter extends CustomPainter {
  _FlatPainter(this.s, this.size) : f = s._f, k = s._k;
  final FlatAirportMapState s;
  final Size size;
  final SimFrame? f;
  final double k;

  @override
  void paint(Canvas c, Size _) {
    c.drawRect(Offset.zero & size, Paint()..color = _bg);
    final geo = s._geo;
    if (geo == null) return;
    final mid = s._area(size).center;
    c.save();
    c.translate(mid.dx, mid.dy);
    c.scale(k);
    c.translate(-s._c.dx, -s._c.dy);
    c.drawPath(s._apron, Paint()..color = const Color(0xFF1B222B));
    c.drawPath(s._bldg, Paint()..color = const Color(0xCCE08A48));
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    c.drawPath(s._taxi, line..color = const Color(0xFF2B3540)..strokeWidth = math.max(20, 3 / k));
    c.drawPath(s._taxi, line..color = const Color(0xFFF2C230)..strokeWidth = 1.2 / k);
    c.drawPath(s._rwy, line..color = const Color(0xFF3A414B)..strokeWidth = math.max(45, 6 / k)..strokeCap = StrokeCap.butt);
    c.drawPath(s._rwy, line..color = const Color(0xFFEEF1F5)..strokeWidth = 1.4 / k);
    if (k > 0.3) {   // the hold-short points once zoomed in (zoomed out they crowd the field)
      for (final h in s._holds) {
        c.drawCircle(h, 2.6 / k, Paint()..color = const Color(0xFFE8443A));
      }
    }
    // routes: cyan to a runway, magenta to a stand, white for a push; the picked one bright
    final fr = f;
    if (fr != null) {
      for (final r in fr.routes) {
        final p = Path();
        for (var i = 0; i < r.coords.length; i++) {
          final q = geo.m(r.coords[i][0], r.coords[i][1]);
          i == 0 ? p.moveTo(q.dx, q.dy) : p.lineTo(q.dx, q.dy);
        }
        final col = r.kind == 'push' ? const Color(0xFFF2F4F7) : r.kind == 'stand' ? const Color(0xFFFF4FD2) : const Color(0xFF22D6FF);
        c.drawPath(p, line..color = col.withValues(alpha: r.selected ? 0.95 : 0.45)..strokeWidth = (r.selected ? 3.2 : 1.8) / k);
      }
    }
    c.restore();
    // runway numbers and aircraft in screen space, so they stay readable at any zoom
    for (final (name, m) in s._rwyLabels) {
      _text(c, name, s._screen(m, size), const TextStyle(fontFamily: AtcFonts.mono, fontSize: 12, fontWeight: FontWeight.w500, color: Colors.white), _bg);
    }
    if (fr == null) return;
    final order = [...fr.aircraft]..sort((a, b) => (a.selected ? 1 : 0) - (b.selected ? 1 : 0));
    for (final a in order) {
      final p = s._screen(geo.m(a.lng, a.lat), size);
      if (!(Offset.zero & size).inflate(40).contains(p)) continue;
      final col = a.selected ? const Color(0xFFFF8A1F) : a.emergency ? const Color(0xFFFF4A3A) : a.request ? const Color(0xFFFFD23F) : a.mine ? Colors.white : const Color(0x99FFFFFF);
      final len = math.max(16.0, a.lengthM * k);
      c.save();
      c.translate(p.dx, p.dy);
      c.rotate(a.heading * math.pi / 180);
      c.drawPath(_plane(len), Paint()..color = col);
      c.restore();
      if (a.selected || a.mine || a.request || a.emergency || !a.onGround) {
        _text(c, a.callsign, p + Offset(0, -len * 0.55 - 10), TextStyle(fontFamily: AtcFonts.mono, fontSize: 11.5, fontWeight: FontWeight.w500, color: col), const Color(0xEE0A0E16));
      }
    }
  }

  /// An aircraft seen from above, nose up, `len` px long.
  static Path _plane(double len) {
    final h = len / 2, w = len * 0.95 / 2;
    return Path()
      ..moveTo(0, -h)
      ..lineTo(len * 0.07, -h * 0.55)
      ..lineTo(len * 0.07, -h * 0.12)
      ..lineTo(w, h * 0.18)
      ..lineTo(w, h * 0.32)
      ..lineTo(len * 0.07, h * 0.16)
      ..lineTo(len * 0.06, h * 0.68)
      ..lineTo(len * 0.2, h * 0.86)
      ..lineTo(len * 0.2, h * 0.97)
      ..lineTo(0, h * 0.9)
      ..lineTo(-len * 0.2, h * 0.97)
      ..lineTo(-len * 0.2, h * 0.86)
      ..lineTo(-len * 0.06, h * 0.68)
      ..lineTo(-len * 0.07, h * 0.16)
      ..lineTo(-w, h * 0.32)
      ..lineTo(-w, h * 0.18)
      ..lineTo(-len * 0.07, -h * 0.12)
      ..lineTo(-len * 0.07, -h * 0.55)
      ..close();
  }

  static void _text(Canvas c, String t, Offset at, TextStyle st, Color halo) {
    final stroke = TextPainter(
      text: TextSpan(text: t, style: st.copyWith(foreground: Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4
        ..color = halo)),
      textDirection: TextDirection.ltr,
    )..layout();
    final fill = TextPainter(text: TextSpan(text: t, style: st), textDirection: TextDirection.ltr)..layout();
    final o = at - Offset(fill.width / 2, fill.height / 2);
    stroke.paint(c, o);
    fill.paint(c, o);
  }

  @override
  bool shouldRepaint(_FlatPainter o) => true;
}
