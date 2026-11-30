// The web build's map: Mapbox's Flutter plugin has no web version, so the browser gets a flat top-down drawing of the
// same airport (aprons, terminals, taxiways, runways from assets/airports/ICAO.geojson) with the live traffic on it.
// Same API as airport_map.dart (AirportMap, AirportMapController), so the game and course screens do not change.
import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart' show rootBundle;

import '../core/models.dart';
import 'fleet.dart';
import 'game_controller.dart';

class AirportMapController {
  _AirportMapState? _s;
  void flyToAirport() => _s?._home();
  void flyToApproach() => _s?._home();
  void flyTopDown() => _s?._home();
  void follow(int id) => _s?._follow(id);
  bool get following => _s?._followId != null;
}

class AirportMap extends StatefulWidget {
  const AirportMap({super.key, required this.game, required this.fleet, this.controller, this.onTapAircraft});
  final GameController game;
  final Fleet fleet;
  final AirportMapController? controller;
  final void Function(int? id)? onTapAircraft;

  @override
  State<AirportMap> createState() => _AirportMapState();
}

class _Geo {
  final List<List<Offset>> runways = [], taxiways = [];
  final List<List<Offset>> aprons = [], terminals = [];
  Rect box = Rect.zero;
}

class _AirportMapState extends State<AirportMap> {
  final _tc = TransformationController();
  _Geo? _geo;
  SimFrame? _frame;
  StreamSubscription<SimFrame>? _sub;
  int? _followId;
  double _lat0 = 37.6, _lng0 = -122.4;

  @override
  void initState() {
    super.initState();
    widget.controller?._s = this;
    final c = widget.game.airport?['center'];
    if (c is List && c.length == 2) { _lng0 = (c[0] as num).toDouble(); _lat0 = (c[1] as num).toDouble(); }
    _sub = widget.game.frames.listen((f) { if (mounted) setState(() => _frame = f); });
    unawaited(_load());
  }

  @override
  void dispose() {
    _sub?.cancel();
    widget.controller?._s = null;
    super.dispose();
  }

  /// Metres east / north of the airport's centre (y down on screen).
  Offset _xy(num lng, num lat) => Offset((lng - _lng0) * 111320 * math.cos(_lat0 * math.pi / 180), -(lat - _lat0) * 110540);

  Future<void> _load() async {
    final icao = widget.game.icao;
    final txt = await rootBundle.loadString('assets/airports/$icao.geojson');
    final g = _Geo();
    List<Offset> line(List c) => [for (final p in c) _xy((p as List)[0] as num, p[1] as num)];
    for (final f in (jsonDecode(txt)['features'] as List)) {
      final geom = f['geometry'] as Map, kind = (f['properties'] as Map)['aeroway'];
      final t = geom['type'], c = geom['coordinates'] as List;
      if (t == 'LineString' && kind == 'runway') g.runways.add(line(c));
      if (t == 'LineString' && kind == 'taxiway') g.taxiways.add(line(c));
      if (t == 'Polygon') (kind == 'terminal' ? g.terminals : g.aprons).add(line(c.first as List));
      if (t == 'MultiPolygon') for (final p in c) { (kind == 'terminal' ? g.terminals : g.aprons).add(line((p as List).first as List)); }
    }
    var r = Rect.zero;
    for (final l in [...g.runways, ...g.taxiways]) { for (final p in l) { r = r == Rect.zero ? Rect.fromCenter(center: p, width: 1, height: 1) : r.expandToInclude(Rect.fromCenter(center: p, width: 1, height: 1)); } }
    g.box = r.inflate(300);
    if (mounted) setState(() => _geo = g);
  }

  void _home() { _followId = null; _tc.value = Matrix4.identity(); }
  void _follow(int id) => setState(() => _followId = id);

  @override
  Widget build(BuildContext context) {
    final g = _geo;
    return ColoredBox(
      color: const Color(0xFF0B0B0C),
      child: g == null
          ? const Center(child: Text('Map (web preview)', style: TextStyle(color: Color(0xFFA2A2A7))))
          : LayoutBuilder(builder: (context, box) {
              final size = Size(box.maxWidth, box.maxHeight);
              final k = math.min(size.width / g.box.width, size.height / g.box.height) * 0.92;
              Offset toPx(Offset m) => Offset(size.width / 2 + (m.dx - g.box.center.dx) * k, size.height / 2 + (m.dy - g.box.center.dy) * k);
              return InteractiveViewer(
                transformationController: _tc,
                minScale: 0.6,
                maxScale: 12,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTapUp: (d) {
                    final f = _frame; if (f == null) return;
                    int? best; var bd = 28.0;
                    for (final a in f.aircraft) { final p = toPx(_xy(a.lng, a.lat)); final dd = (p - d.localPosition).distance; if (dd < bd) { bd = dd; best = a.id; } }
                    widget.onTapAircraft?.call(best);
                  },
                  child: CustomPaint(size: size, painter: _Painter(g, _frame, toPx, _xy, k)),
                ),
              );
            }),
    );
  }
}

class _Painter extends CustomPainter {
  _Painter(this.g, this.f, this.toPx, this.xy, this.k);
  final _Geo g;
  final SimFrame? f;
  final Offset Function(Offset) toPx;
  final Offset Function(num, num) xy;
  final double k;

  @override
  void paint(Canvas c, Size size) {
    Path poly(List<Offset> pts) => Path()..addPolygon([for (final p in pts) toPx(p)], true);
    Path pl(List<Offset> pts) { final p = Path(); for (var i = 0; i < pts.length; i++) { final q = toPx(pts[i]); i == 0 ? p.moveTo(q.dx, q.dy) : p.lineTo(q.dx, q.dy); } return p; }
    final apron = Paint()..color = const Color(0xFF1E1E21);
    for (final a in g.aprons) { c.drawPath(poly(a), apron); }
    final term = Paint()..color = const Color(0xFF3A3A40);
    for (final a in g.terminals) { c.drawPath(poly(a), term); }
    final twy = Paint()..color = const Color(0xFF55555C)..style = PaintingStyle.stroke..strokeWidth = math.max(1.2, 22 * k)..strokeCap = StrokeCap.round..strokeJoin = StrokeJoin.round;
    for (final t in g.taxiways) { c.drawPath(pl(t), twy); }
    final rwy = Paint()..color = const Color(0xFF8E8E96)..style = PaintingStyle.stroke..strokeWidth = math.max(2.5, 50 * k);
    for (final r in g.runways) { c.drawPath(pl(r), rwy); }
    final fr = f; if (fr == null) return;
    // the selected flight's taxi route
    for (final r in fr.routes) {
      final p = Paint()..color = (r.selected ? const Color(0xFFF5933F) : const Color(0x66F5933F))..style = PaintingStyle.stroke..strokeWidth = r.selected ? 3 : 1.5;
      c.drawPath(pl([for (final q in r.coords) xy(q[0], q[1])]), p);
    }
    for (final a in fr.aircraft) {
      final p = toPx(xy(a.lng, a.lat)), sel = a.id == fr.selected;
      final col = sel ? const Color(0xFFF5933F) : a.onGround ? const Color(0xFFFFFFFF) : const Color(0xFF57CD50);
      final h = a.heading * math.pi / 180, len = math.max(7.0, a.lengthM * k * 1.4);
      final dir = Offset(math.sin(h), -math.cos(h)), side = Offset(-dir.dy, dir.dx);
      c.drawPath(Path()..moveTo((p + dir * len * .6).dx, (p + dir * len * .6).dy)..lineTo((p - dir * len * .5 + side * len * .45).dx, (p - dir * len * .5 + side * len * .45).dy)..lineTo((p - dir * len * .3).dx, (p - dir * len * .3).dy)..lineTo((p - dir * len * .5 - side * len * .45).dx, (p - dir * len * .5 - side * len * .45).dy)..close(), Paint()..color = col);
      final tp = TextPainter(text: TextSpan(text: a.callsign, style: TextStyle(color: col, fontSize: 10, fontWeight: sel ? FontWeight.w700 : FontWeight.w500)), textDirection: TextDirection.ltr)..layout();
      tp.paint(c, p + const Offset(8, -14));
    }
  }

  @override
  bool shouldRepaint(_Painter o) => o.f != f || o.k != k;
}
