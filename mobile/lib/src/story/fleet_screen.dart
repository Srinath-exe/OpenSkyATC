// "The fleet" (the web's /aircraft and /fleet): every aircraft this app flies, in its own colours. A big card on top
// (roll the dice for another), the airlines as chips, and the whole fleet below; tap one to put it on the card.
// Data: assets/fleet/catalog.json (mobile/tool/fleet/catalog.mjs, from the site's fleet catalogue) and the app's own
// aircraft pictures (assets/fleet/thumbs).

import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../audio/sfx.dart';
import '../ui/theme.dart';
import 'kit.dart';

class Plane {
  Plane.fromJson(Map<String, dynamic> j)
      : file = j['f'] as String,
        type = j['t'] as String?,
        model = j['m'] as String,
        airline = j['a'] as String?,
        icao = j['i'] as String?,
        logo = j['logo'] == true,
        wake = j['w'] as String?,
        engines = (j['e'] as num?)?.toInt(),
        body = j['b'] as String?,
        cargo = j['c'] == true,
        colours = [for (final c in (j['col'] as List? ?? const [])) _hex(c as String)];
  final String file, model;
  final String? type, airline, icao, wake, body;
  final bool logo, cargo;
  final int? engines;
  final List<Color> colours;
  String get picture => 'assets/fleet/thumbs/${file.replaceAll('.glb', '.webp')}';
  String get maker => model.startsWith('Airbus') ? 'Airbus' : model.startsWith('Boeing') ? 'Boeing' : model.split(' ').first;
  static Color _hex(String s) => Color(int.parse('FF${s.replaceAll('#', '').padLeft(6, '0').substring(0, 6)}', radix: 16));
}

class FleetScreen extends StatefulWidget {
  const FleetScreen({super.key, required this.host});
  final StoryHost host;
  @override
  State<FleetScreen> createState() => _FleetScreenState();
}

class _FleetScreenState extends State<FleetScreen> {
  List<Plane> _all = const [];
  Map<String, int> _total = const {};
  Plane? _hero;
  String? _airline; // null: everyone; '' : house colours
  int _roll = 0;
  final _rng = math.Random();

  @override
  void initState() {
    super.initState();
    rootBundle.loadString('assets/fleet/catalog.json').then((s) {
      final j = jsonDecode(s) as Map<String, dynamic>;
      final all = [for (final p in j['planes'] as List) Plane.fromJson(p as Map<String, dynamic>)];
      if (!mounted) return;
      setState(() {
        _all = all;
        _total = (j['total'] as Map).map((k, v) => MapEntry(k as String, (v as num).toInt()));
        final liveried = all.where((p) => p.airline != null).toList();
        _hero = (liveried.isEmpty ? all : liveried)[_rng.nextInt((liveried.isEmpty ? all : liveried).length)];
      });
    });
  }

  List<Plane> get _shown => _airline == null ? _all : _all.where((p) => (p.airline ?? '') == _airline).toList();

  void _dice() {
    final pool = _shown.where((p) => p != _hero).toList();
    if (pool.isEmpty) return;
    HapticFeedback.lightImpact();
    Sfx.I.ui('swipe');
    setState(() {
      _hero = pool[_rng.nextInt(pool.length)];
      _roll++;
    });
  }

  @override
  Widget build(BuildContext context) {
    final airlines = <String, Plane>{};
    for (final p in _all) {
      if (p.airline != null) airlines.putIfAbsent(p.airline!, () => p);
    }
    final names = airlines.keys.toList()..sort();
    final shown = _shown, hero = _hero;
    return StoryScaffold(page: StoryPage.fleet, host: widget.host, children: [
      Padding(
        padding: const EdgeInsets.fromLTRB(20, 30, 20, 0),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Rv(child: eyebrow('The fleet')),
          Rv(d: 1, child: headline('Every aircraft, *in its own colours.*', size: 44)),
          Rv(
            d: 2,
            child: lead(_all.isEmpty
                ? ''
                : '${_all.length} aircraft fly in this app, ${airlines.length} airlines in their real liveries. On the site the whole catalogue is ${fmtNum(_total['liveries'] ?? 0)} liveries on ${_total['models'] ?? 0} models. Roll the dice for another, or pick one below.'),
          ),
        ]),
      ),
      if (hero != null) Padding(padding: const EdgeInsets.fromLTRB(16, 24, 16, 0), child: _HeroCard(key: ValueKey('${hero.file}$_roll'), plane: hero, onDice: _dice)),
      // the airlines
      if (names.isNotEmpty)
        SizedBox(
          height: 64,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.fromLTRB(16, 18, 16, 6),
            children: [
              _Chip(label: 'All ${_all.length}', on: _airline == null, onTap: () => setState(() => _airline = null)),
              _Chip(label: 'House colours', on: _airline == '', onTap: () => setState(() => _airline = '')),
              for (final n in names) _Chip(label: n, logo: airlines[n]!.logo ? 'assets/fleet/logos/${airlines[n]!.icao}.webp' : null, on: _airline == n, onTap: () => setState(() => _airline = n)),
            ],
          ),
        ),
      // the fleet
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
        child: LayoutBuilder(builder: (_, box) {
          final w = (box.maxWidth - 10) / 2;
          return Wrap(spacing: 10, runSpacing: 10, children: [
            for (final p in shown)
              GestureDetector(
                onTap: () {
                  HapticFeedback.selectionClick();
                  Sfx.I.ui('select');
                  setState(() {
                    _hero = p;
                    _roll++;
                  });
                  Scrollable.maybeOf(context)?.position.animateTo(0, duration: const Duration(milliseconds: 500), curve: Curves.easeOutCubic);
                },
                child: Container(
                  width: w,
                  padding: const EdgeInsets.fromLTRB(10, 12, 10, 10),
                  decoration: BoxDecoration(
                    color: p == hero ? const Color(0x14F5933F) : SC.card,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: p == hero ? const Color(0x66F5933F) : SC.line),
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    AspectRatio(aspectRatio: 4, child: Image.asset(p.picture, fit: BoxFit.contain, cacheWidth: 400)),
                    const SizedBox(height: 8),
                    Row(children: [
                      if (p.logo) ...[ClipRRect(borderRadius: BorderRadius.circular(4), child: Image.asset('assets/fleet/logos/${p.icao}.webp', width: 16, height: 16)), const SizedBox(width: 6)],
                      Expanded(child: Text(p.airline ?? 'House colours', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, fontWeight: FontWeight.w700, color: SC.ink))),
                    ]),
                    const SizedBox(height: 2),
                    Text(p.model, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 11.5, color: SC.muted)),
                  ]),
                ),
              ),
          ]);
        }),
      ),
      fine('     Aircraft by the FlightGear community (GNU GPL v2), airline logos by Jxck-S; names, logos and liveries belong to their owners.'),
      closer('Now *fly them.*', [if (widget.host.onPlay != null) Btn('Play now', onTap: widget.host.onPlay)]),
    ]);
  }
}

class _HeroCard extends StatefulWidget {
  const _HeroCard({super.key, required this.plane, required this.onDice});
  final Plane plane;
  final VoidCallback onDice;
  @override
  State<_HeroCard> createState() => _HeroCardState();
}

class _HeroCardState extends State<_HeroCard> with SingleTickerProviderStateMixin {
  late final AnimationController _a = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100))..forward();
  @override
  void dispose() {
    _a.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.plane;
    final tint = p.colours.isNotEmpty ? p.colours.first : SC.o;
    String wake(String? w) => switch (w) { 'J' => 'Super', 'H' => 'Heavy', 'M' => 'Medium', 'L' => 'Light', _ => '—' };
    Widget fact(String k, String v) => Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(k.toUpperCase(), style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 10, letterSpacing: 1.2, color: SC.faint)),
            const SizedBox(height: 3),
            Text(v, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 14, fontWeight: FontWeight.w700, color: SC.ink)),
          ]),
        );
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: SC.line),
        gradient: RadialGradient(center: const Alignment(0, -0.3), radius: 1.1, colors: [tint.withValues(alpha: 0.22), const Color(0xFF0E0E12)]),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 16, 10, 0),
          child: Row(children: [
            if (p.logo) ...[ClipRRect(borderRadius: BorderRadius.circular(6), child: Image.asset('assets/fleet/logos/${p.icao}.webp', width: 28, height: 28)), const SizedBox(width: 10)],
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(p.airline ?? 'House colours', style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 16, fontWeight: FontWeight.w800, color: SC.ink)),
                Text([if (p.icao != null) p.icao!, if (p.type != null) p.type!].join(' · '), style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 11.5, color: SC.muted)),
              ]),
            ),
            IconButton(onPressed: widget.onDice, tooltip: 'Another one', icon: const Icon(Icons.casino_rounded, color: SC.o, size: 28)),
          ]),
        ),
        // the aircraft flies in from the right and settles
        AnimatedBuilder(
          animation: _a,
          builder: (_, child) {
            final t = const Cubic(0.16, 1, 0.3, 1).transform(_a.value);
            return Opacity(opacity: _a.value.clamp(0, 1), child: Transform.translate(offset: Offset(120 * (1 - t), -16 * (1 - t)), child: Transform.scale(scale: 0.9 + 0.1 * t, child: child)));
          },
          child: Padding(padding: const EdgeInsets.fromLTRB(8, 18, 8, 10), child: AspectRatio(aspectRatio: 4, child: Image.asset(p.picture, fit: BoxFit.contain))),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 4, 18, 0),
          child: Text(p.model, style: const TextStyle(fontFamily: SC.serif, fontSize: 30, height: 1.05, color: SC.ink)),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 14, 18, 16),
          child: Row(children: [
            fact('Maker', p.maker),
            fact('Wake', wake(p.wake)),
            fact('Engines', p.engines?.toString() ?? '—'),
            fact('Body', p.cargo ? 'Cargo' : switch (p.body) { 'wide' => 'Wide', 'narrow' => 'Narrow', 'regional' => 'Regional', _ => '—' }),
          ]),
        ),
        if (p.colours.isNotEmpty)
          Container(
            height: 6,
            margin: const EdgeInsets.fromLTRB(18, 0, 18, 18),
            child: ClipRRect(borderRadius: BorderRadius.circular(3), child: Row(children: [for (final c in p.colours) Expanded(child: Container(color: c))])),
          ),
      ]),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.label, required this.on, required this.onTap, this.logo});
  final String label;
  final bool on;
  final VoidCallback onTap;
  final String? logo;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(right: 8),
        child: GestureDetector(
          onTap: () {
            HapticFeedback.selectionClick();
            Sfx.I.ui('tap');
            onTap();
          },
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 180),
            padding: EdgeInsets.fromLTRB(logo != null ? 6 : 12, 6, 12, 6),
            decoration: BoxDecoration(color: on ? SC.o : SC.card, borderRadius: BorderRadius.circular(999), border: Border.all(color: on ? SC.o : SC.line)),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              if (logo != null) ...[ClipRRect(borderRadius: BorderRadius.circular(999), child: Image.asset(logo!, width: 22, height: 22)), const SizedBox(width: 6)],
              Text(label, style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, fontWeight: FontWeight.w600, color: on ? const Color(0xFF1A0F05) : SC.ink)),
            ]),
          ),
        ),
      );
}
