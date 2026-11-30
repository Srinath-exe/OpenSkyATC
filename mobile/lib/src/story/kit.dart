// The parts the three story screens share (the web's src/game/Story/Story.tsx and story.module.css): the top bar with
// the three screens, parts that fade and lift in when scrolled to, numbers that count up, the call chain, phone
// frames, tinted stack panels and the stamp badges. Dark like the game; Playfair headlines with an orange word.

import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../audio/sfx.dart';
import '../ui/logo_mark.dart';
import '../ui/theme.dart';

class SC {
  static const bg = Color(0xFF0B0B0D), ink = Color(0xFFF3EFE6), muted = Color(0x9EF3EFE6), faint = Color(0x73F3EFE6);
  static const line = Color(0x1AF3EFE6), card = Color(0x0AF3EFE6), o = Color(0xFFF5933F);
  static const serif = 'PlayfairDisplay';
}

/// Which story screen, for the top bar.
enum StoryPage { game, models, fleet }

/// What the story screens can do beyond themselves: open the others, and start a shift (from the landing only).
class StoryHost {
  const StoryHost({required this.open, this.onPlay, this.onLearn});
  final void Function(BuildContext context, StoryPage page) open;
  final VoidCallback? onPlay, onLearn;
}

/// One story screen: the bar on top, the page scrolling under it.
class StoryScaffold extends StatelessWidget {
  const StoryScaffold({super.key, required this.page, required this.host, required this.children});
  final StoryPage page;
  final StoryHost host;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final pad = MediaQuery.paddingOf(context);
    Widget tab(StoryPage p, String label) {
      final on = p == page;
      return GestureDetector(
        onTap: on
            ? null
            : () {
                Sfx.I.ui('tap');
                host.open(context, p);
              },
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
          decoration: BoxDecoration(color: on ? const Color(0x14F3EFE6) : null, borderRadius: BorderRadius.circular(999)),
          child: Text(label, style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, fontWeight: FontWeight.w600, color: on ? SC.ink : SC.muted)),
        ),
      );
    }

    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light.copyWith(statusBarColor: Colors.transparent),
      child: Scaffold(
        backgroundColor: SC.bg,
        body: Stack(children: [
          Positioned.fill(
            child: ListView(
              padding: EdgeInsets.only(top: pad.top + 56, bottom: pad.bottom + 24),
              children: children,
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            top: 0,
            child: Container(
              padding: EdgeInsets.fromLTRB(4, pad.top + 4, 10, 6),
              decoration: const BoxDecoration(
                gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0xF20B0B0D), Color(0xCC0B0B0D)]),
                border: Border(bottom: BorderSide(color: SC.line)),
              ),
              child: Row(children: [
                IconButton(onPressed: () => Navigator.of(context).maybePop(), icon: const Icon(Icons.arrow_back_rounded, color: SC.muted), tooltip: 'Back'),
                const LogoMark(size: 20),
                const SizedBox(width: 8),
                Expanded(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerRight,
                    child: Row(mainAxisSize: MainAxisSize.min, children: [tab(StoryPage.game, 'The game'), tab(StoryPage.models, 'Models'), tab(StoryPage.fleet, 'Fleet')]),
                  ),
                ),
                if (host.onPlay != null) ...[
                  const SizedBox(width: 4),
                  GestureDetector(
                    onTap: host.onPlay,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(color: SC.o, borderRadius: BorderRadius.circular(999)),
                      child: const Text('Play', style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF1A0F05))),
                    ),
                  ),
                ],
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}

// ── seen: a part fades and lifts in the first time it comes on screen ──

mixin _Seen<T extends StatefulWidget> on State<T> {
  ScrollPosition? _pos;
  bool seen = false;
  double get seenAt => 0.94;
  void onSeen();

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final p = Scrollable.maybeOf(context)?.position;
    if (p != _pos) {
      _pos?.removeListener(_check);
      _pos = p?..addListener(_check);
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _check());
  }

  void _check() {
    if (seen || !mounted) return;
    final box = context.findRenderObject() as RenderBox?;
    if (box == null || !box.attached || !box.hasSize) return;
    final top = box.localToGlobal(Offset.zero).dy, h = MediaQuery.sizeOf(context).height;
    if (top < h * seenAt && top + box.size.height > 0) {
      seen = true;
      _pos?.removeListener(_check);
      onSeen();
    }
  }

  @override
  void dispose() {
    _pos?.removeListener(_check);
    super.dispose();
  }
}

class Rv extends StatefulWidget {
  const Rv({super.key, required this.child, this.d = 0});
  final Widget child;
  final int d;
  @override
  State<Rv> createState() => _RvState();
}

class _RvState extends State<Rv> with SingleTickerProviderStateMixin, _Seen<Rv> {
  late final AnimationController _a = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));
  @override
  void onSeen() => Future<void>.delayed(Duration(milliseconds: widget.d * 80), () {
        if (mounted) _a.forward();
      });
  @override
  void dispose() {
    _a.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _a,
        builder: (_, child) {
          final t = const Cubic(0.16, 1, 0.3, 1).transform(_a.value);
          return Opacity(opacity: t, child: Transform.translate(offset: Offset(0, 26 * (1 - t)), child: child));
        },
        child: widget.child,
      );
}

/// A number that counts up the first time it is seen.
class Count extends StatefulWidget {
  const Count(this.to, {super.key, this.dec = 0, this.pre = '', this.suf = '', this.style});
  final double to;
  final int dec;
  final String pre, suf;
  final TextStyle? style;
  @override
  State<Count> createState() => _CountState();
}

class _CountState extends State<Count> with SingleTickerProviderStateMixin, _Seen<Count> {
  late final AnimationController _a = AnimationController(vsync: this, duration: const Duration(milliseconds: 1400));
  @override
  double get seenAt => 0.85;
  @override
  void onSeen() => _a.forward();
  @override
  void dispose() {
    _a.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: _a,
        builder: (_, _) {
          final v = widget.to * (1 - math.pow(1 - _a.value, 3));
          return Text('${widget.pre}${fmtNum(v, widget.dec)}${widget.suf}', style: widget.style);
        },
      );
}

String fmtNum(num v, [int dec = 0]) {
  final s = v.toStringAsFixed(dec), parts = s.split('.');
  final whole = parts[0].replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
  return parts.length > 1 ? '$whole.${parts[1]}' : whole;
}

// ── type ──

/// A headline where *starred* words are the orange italic ones: "You are the *controller.*"
Widget headline(String text, {double size = 40, double height = 1.02, TextAlign align = TextAlign.start}) {
  final spans = <TextSpan>[];
  final re = RegExp(r'\*([^*]+)\*');
  var at = 0;
  for (final m in re.allMatches(text)) {
    if (m.start > at) spans.add(TextSpan(text: text.substring(at, m.start)));
    spans.add(TextSpan(text: m.group(1), style: const TextStyle(fontStyle: FontStyle.italic, color: SC.o)));
    at = m.end;
  }
  if (at < text.length) spans.add(TextSpan(text: text.substring(at)));
  return Text.rich(TextSpan(children: spans), textAlign: align, style: TextStyle(fontFamily: SC.serif, fontSize: size, height: height, letterSpacing: -size * 0.02, color: SC.ink));
}

Widget eyebrow(String t, {Color color = SC.o}) => Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Text(t.toUpperCase(), style: TextStyle(fontFamily: AtcFonts.mono, fontSize: 11.5, fontWeight: FontWeight.w500, letterSpacing: 1.8, color: color, height: 1)),
    );

Widget lead(String t, {double top = 16}) => Padding(padding: EdgeInsets.only(top: top), child: Text(t, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 16, height: 1.55, color: SC.muted)));

Widget fine(String t) => Padding(padding: const EdgeInsets.only(top: 12), child: Text(t, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, height: 1.5, color: SC.faint)));

Widget sub(String t) => Padding(padding: const EdgeInsets.only(top: 34, bottom: 14), child: Text(t, style: const TextStyle(fontFamily: SC.serif, fontSize: 24, height: 1.1, color: SC.ink)));

/// A part of the page: its eyebrow, headline and lead, then what it shows. `rule` draws the line above it.
class Section extends StatelessWidget {
  const Section({super.key, required this.eyebrow, required this.title, this.lead, this.children = const [], this.rule = false});
  final String eyebrow, title;
  final String? lead;
  final List<Widget> children;
  final bool rule;
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.symmetric(horizontal: 20),
        padding: const EdgeInsets.only(top: 52, bottom: 20),
        decoration: rule ? const BoxDecoration(border: Border(top: BorderSide(color: SC.line))) : null,
        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Rv(child: _Eyebrow(eyebrow)),
          Rv(d: 1, child: headline(title, size: 38)),
          if (lead != null) Rv(d: 2, child: _Lead(lead!)),
          ...children,
        ]),
      );
}

class _Eyebrow extends StatelessWidget {
  const _Eyebrow(this.t);
  final String t;
  @override
  Widget build(BuildContext context) => eyebrow(t);
}

class _Lead extends StatelessWidget {
  const _Lead(this.t);
  final String t;
  @override
  Widget build(BuildContext context) => lead(t);
}

class Btn extends StatelessWidget {
  const Btn(this.label, {super.key, required this.onTap, this.ghost = false});
  final String label;
  final VoidCallback? onTap;
  final bool ghost;
  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap == null
            ? null
            : () {
                HapticFeedback.selectionClick();
                onTap!();
              },
        child: Container(
          height: 46,
          padding: const EdgeInsets.symmetric(horizontal: 20),
          decoration: BoxDecoration(color: ghost ? null : SC.o, borderRadius: BorderRadius.circular(999), border: ghost ? Border.all(color: const Color(0x40F3EFE6)) : null),
          child: Row(mainAxisSize: MainAxisSize.min, children: [
            Flexible(child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 14.5, fontWeight: FontWeight.w700, color: ghost ? SC.ink : const Color(0xFF1A0F05)))),
          ]),
        ),
      );
}

Widget ctas(List<Widget> b, {double top = 26}) => Padding(padding: EdgeInsets.only(top: top), child: Wrap(spacing: 10, runSpacing: 10, children: b));

// ── pieces ──

/// The scalloped stamp badges with a number.
class Badges extends StatelessWidget {
  const Badges({super.key, required this.items});
  final List<(Color tint, double rot, String label, Widget value)> items;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 30, 16, 10),
        child: Wrap(alignment: WrapAlignment.center, spacing: 10, runSpacing: 10, children: [
          for (var i = 0; i < items.length; i++)
            Rv(
              d: i,
              child: Transform.rotate(
                angle: items[i].$2 * math.pi / 180,
                child: SizedBox(
                  width: 136,
                  height: 136,
                  child: ClipPath(
                    clipper: _Scallop(),
                    child: Container(
                      color: items[i].$1,
                      padding: const EdgeInsets.all(22),
                      alignment: Alignment.center,
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                        DefaultTextStyle.merge(style: const TextStyle(fontFamily: SC.serif, fontSize: 32, fontWeight: FontWeight.w500, height: 1, color: Color(0xFF160C04)), child: items[i].$4),
                        const SizedBox(height: 6),
                        Text(items[i].$3, textAlign: TextAlign.center, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 11.5, fontWeight: FontWeight.w600, height: 1.25, color: Color(0xFF160C04))),
                      ]),
                    ),
                  ),
                ),
              ),
            ),
        ]),
      );
}

class _Scallop extends CustomClipper<Path> {
  @override
  Path getClip(Size s) {
    final p = Path(), c = s.center(Offset.zero), r = s.width / 2;
    const n = 32;
    for (var i = 0; i <= n; i++) {
      final a = i / n * math.pi * 2, k = i.isEven ? 1.0 : 0.9;
      final q = c + Offset(math.cos(a) * r * k, math.sin(a) * r * k);
      i == 0 ? p.moveTo(q.dx, q.dy) : p.lineTo(q.dx, q.dy);
    }
    return p..close();
  }

  @override
  bool shouldReclip(_) => false;
}

/// One spoken call, all the way round: each step lights in turn while a pulse runs down the line.
class Chain extends StatefulWidget {
  const Chain({super.key, required this.steps});
  final List<(String k, String t, String? m)> steps;
  @override
  State<Chain> createState() => _ChainState();
}

class _ChainState extends State<Chain> with SingleTickerProviderStateMixin {
  late final AnimationController _a = AnimationController(vsync: this, duration: Duration(milliseconds: 700 * widget.steps.length))..repeat();
  @override
  void dispose() {
    _a.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 30),
        child: AnimatedBuilder(
          animation: _a,
          builder: (_, _) {
            final n = widget.steps.length, lit = (_a.value * n).floor() % n, frac = _a.value * n - (_a.value * n).floor();
            return Column(children: [
              for (var i = 0; i < n; i++)
                Rv(
                  d: i,
                  child: IntrinsicHeight(
                    child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                      SizedBox(
                        width: 44,
                        child: Stack(alignment: Alignment.topCenter, children: [
                          if (i < n - 1)
                            Positioned(
                              top: 40,
                              bottom: 0,
                              child: Container(
                                width: 1.5,
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    begin: Alignment.topCenter,
                                    end: Alignment.bottomCenter,
                                    colors: i == lit ? [SC.line, SC.o, SC.line] : [SC.line, SC.line, SC.line],
                                    stops: i == lit ? [math.max(0, frac - 0.3), frac, math.min(1, frac + 0.3)] : null,
                                  ),
                                ),
                              ),
                            ),
                          AnimatedContainer(
                            duration: const Duration(milliseconds: 250),
                            width: 38,
                            height: 38,
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: SC.bg,
                              border: Border.all(color: i == lit ? SC.o : SC.line, width: 1.5),
                              boxShadow: i == lit ? const [BoxShadow(color: Color(0x24F5933F), spreadRadius: 6)] : null,
                            ),
                            child: Text((i + 1).toString().padLeft(2, '0'), style: TextStyle(fontFamily: AtcFonts.mono, fontSize: 11.5, color: i == lit ? Colors.white : SC.muted)),
                          ),
                        ]),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Padding(
                          padding: const EdgeInsets.only(top: 8, bottom: 22),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Text(widget.steps[i].$1, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 16, fontWeight: FontWeight.w700, color: SC.ink)),
                            const SizedBox(height: 3),
                            Text(widget.steps[i].$2, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 14, height: 1.45, color: SC.muted)),
                            if (widget.steps[i].$3 != null) ...[
                              const SizedBox(height: 4),
                              Text(widget.steps[i].$3!, style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 11.5, color: SC.o)),
                            ],
                          ]),
                        ),
                      ),
                    ]),
                  ),
                ),
            ]);
          },
        ),
      );
}

/// Phrases running past, like a ticker.
class Marquee extends StatefulWidget {
  const Marquee({super.key, required this.words});
  final List<String> words;
  @override
  State<Marquee> createState() => _MarqueeState();
}

class _MarqueeState extends State<Marquee> with SingleTickerProviderStateMixin {
  late final AnimationController _a = AnimationController(vsync: this, duration: const Duration(seconds: 40))..repeat();
  final _key = GlobalKey();
  double _w = 0;
  @override
  void dispose() {
    _a.dispose();
    super.dispose();
  }

  Widget _row([Key? key]) => Row(key: key, mainAxisSize: MainAxisSize.min, children: [
        for (final w in widget.words)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 18),
            child: Text.rich(TextSpan(children: [
              TextSpan(text: w),
              const TextSpan(text: '   ✦', style: TextStyle(color: SC.o, fontSize: 18)),
            ]), style: const TextStyle(fontFamily: SC.serif, fontStyle: FontStyle.italic, fontSize: 28, color: SC.ink)),
          ),
      ]);

  @override
  Widget build(BuildContext context) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final w = (_key.currentContext?.findRenderObject() as RenderBox?)?.size.width ?? 0;
      if (w != _w && mounted) setState(() => _w = w);
    });
    return Container(
      margin: const EdgeInsets.symmetric(vertical: 40),
      padding: const EdgeInsets.symmetric(vertical: 18),
      decoration: const BoxDecoration(border: Border.symmetric(horizontal: BorderSide(color: SC.line))),
      height: 74,
      child: ClipRect(
        child: AnimatedBuilder(
          animation: _a,
          builder: (_, child) => OverflowBox(
            alignment: Alignment.centerLeft,
            maxWidth: double.infinity,
            child: Transform.translate(offset: Offset(-_a.value * _w, 0), child: child),
          ),
          child: Row(mainAxisSize: MainAxisSize.min, children: [_row(_key), _row()]),
        ),
      ),
    );
  }
}

class StoryCard extends StatelessWidget {
  const StoryCard({super.key, required this.k, required this.title, required this.text, this.tag, this.big});
  final String k, title, text;
  final String? tag;
  final Widget? big;
  @override
  Widget build(BuildContext context) => Container(
        margin: const EdgeInsets.only(top: 12),
        padding: const EdgeInsets.fromLTRB(22, 22, 22, 22),
        decoration: BoxDecoration(color: SC.card, borderRadius: BorderRadius.circular(18), border: Border.all(color: SC.line)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(k, style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 12, color: SC.o)),
          const SizedBox(height: 12),
          big ?? Text(title, style: const TextStyle(fontFamily: SC.serif, fontSize: 25, fontWeight: FontWeight.w500, height: 1.1, color: SC.ink)),
          const SizedBox(height: 8),
          Text(text, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 14.5, height: 1.5, color: SC.muted)),
          if (tag != null) ...[
            const SizedBox(height: 14),
            Text(tag!, style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 11.5, color: SC.faint)),
          ],
        ]),
      );
}

/// Big numbers in a grid with hairlines between them.
class Metrics extends StatelessWidget {
  const Metrics({super.key, required this.items, this.cols = 2, this.top = 30});
  final List<(Widget value, String label)> items;
  final int cols;
  final double top;
  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.only(top: top),
        child: Container(
          decoration: BoxDecoration(color: SC.line, borderRadius: BorderRadius.circular(18), border: Border.all(color: SC.line)),
          clipBehavior: Clip.antiAlias,
          child: LayoutBuilder(builder: (_, box) {
            final w = (box.maxWidth - (cols - 1)) / cols;
            return Wrap(spacing: 1, runSpacing: 1, children: [
              for (var i = 0; i < items.length; i++)
                Container(
                  width: items.length.isOdd && i == items.length - 1 ? box.maxWidth : w,
                  color: SC.bg,
                  padding: const EdgeInsets.fromLTRB(18, 22, 18, 22),
                  child: Rv(
                    d: i,
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      DefaultTextStyle.merge(style: const TextStyle(fontFamily: SC.serif, fontSize: 38, height: 1, letterSpacing: -0.6, color: SC.ink), child: items[i].$1),
                      const SizedBox(height: 10),
                      Text(items[i].$2, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, height: 1.45, color: SC.muted)),
                    ]),
                  ),
                ),
            ]);
          }),
        ),
      );
}

/// Points with an orange dot.
class Facts extends StatelessWidget {
  const Facts({super.key, required this.items});
  final List<(String head, String text)> items;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 24),
        child: Column(children: [
          for (var i = 0; i < items.length; i++)
            Rv(
              d: i,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(width: 8, height: 8, margin: const EdgeInsets.only(top: 8, left: 4, right: 14), decoration: const BoxDecoration(color: SC.o, shape: BoxShape.circle)),
                  Expanded(
                    child: Text.rich(TextSpan(children: [
                      TextSpan(text: '${items[i].$1} ', style: const TextStyle(fontWeight: FontWeight.w700, color: SC.ink)),
                      TextSpan(text: items[i].$2),
                    ]), style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 15, height: 1.55, color: SC.muted)),
                  ),
                ]),
              ),
            ),
        ]),
      );
}

/// The tech stack: tinted panels of chips.
class StackPanels extends StatelessWidget {
  const StackPanels({super.key, required this.groups});
  final List<(String title, Color tint, List<(String name, String? note)> items)> groups;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 26),
        child: Column(children: [
          for (var g = 0; g < groups.length; g++)
            Rv(
              d: g,
              child: Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(color: groups[g].$2.withValues(alpha: 0.07), borderRadius: BorderRadius.circular(18), border: Border.all(color: groups[g].$2.withValues(alpha: 0.22))),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(groups[g].$1, style: TextStyle(fontFamily: SC.serif, fontSize: 21, color: groups[g].$2)),
                  const SizedBox(height: 12),
                  Wrap(spacing: 8, runSpacing: 8, children: [
                    for (final (name, note) in groups[g].$3)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
                        decoration: BoxDecoration(color: const Color(0x0DF3EFE6), borderRadius: BorderRadius.circular(10), border: Border.all(color: SC.line)),
                        child: Row(mainAxisSize: MainAxisSize.min, children: [
                          Container(width: 7, height: 7, decoration: BoxDecoration(color: groups[g].$2, shape: BoxShape.circle)),
                          const SizedBox(width: 8),
                          Flexible(
                            child: Text.rich(TextSpan(children: [
                              TextSpan(text: name, style: const TextStyle(fontWeight: FontWeight.w600, color: SC.ink)),
                              if (note != null) TextSpan(text: '  $note', style: const TextStyle(color: SC.faint, fontSize: 11.5)),
                            ]), style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13)),
                          ),
                        ]),
                      ),
                  ]),
                ]),
              ),
            ),
        ]),
      );
}

/// A phone frame round a screenshot.
class PhoneShot extends StatelessWidget {
  const PhoneShot(this.asset, {super.key, this.tilt = 0, this.width = 170});
  final String asset;
  final double tilt, width;
  @override
  Widget build(BuildContext context) => Transform.rotate(
        angle: tilt * math.pi / 180,
        child: Container(
          width: width,
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: const Color(0xFF16161A),
            borderRadius: BorderRadius.circular(width * 0.16),
            border: Border.all(color: const Color(0xFF2A2A30), width: 1.5),
            boxShadow: const [BoxShadow(color: Color(0xB3000000), blurRadius: 40, offset: Offset(0, 24), spreadRadius: -10)],
          ),
          child: ClipRRect(borderRadius: BorderRadius.circular(width * 0.13), child: AspectRatio(aspectRatio: 9 / 19.5, child: Image.asset(asset, fit: BoxFit.cover, alignment: Alignment.topCenter))),
        ),
      );
}

/// A browser window round a screenshot.
class BrowserShot extends StatelessWidget {
  const BrowserShot(this.asset, {super.key});
  final String asset;
  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(color: const Color(0xFF15151A), borderRadius: BorderRadius.circular(12), border: Border.all(color: SC.line), boxShadow: const [BoxShadow(color: Color(0x99000000), blurRadius: 40, offset: Offset(0, 20), spreadRadius: -12)]),
        clipBehavior: Clip.antiAlias,
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
            child: Row(children: [
              for (final c in const [Color(0xFFFF5F57), Color(0xFFFEBC2E), Color(0xFF28C840)]) Container(width: 8, height: 8, margin: const EdgeInsets.only(right: 5), decoration: BoxDecoration(color: c, shape: BoxShape.circle)),
              const SizedBox(width: 8),
              const Text('openatc.aeon-labs.site', style: TextStyle(fontFamily: AtcFonts.mono, fontSize: 10, color: SC.faint)),
            ]),
          ),
          Image.asset(asset, fit: BoxFit.cover),
        ]),
      );
}

/// Bars that grow the first time they are seen. Rows: name, small line, value, its text, ours.
class Bars extends StatefulWidget {
  const Bars({super.key, required this.rows, this.max});
  final List<(String, String, double, String, bool)> rows;
  final double? max;
  @override
  State<Bars> createState() => _BarsState();
}

class _BarsState extends State<Bars> with SingleTickerProviderStateMixin, _Seen<Bars> {
  late final AnimationController _a = AnimationController(vsync: this, duration: const Duration(milliseconds: 1200));
  @override
  void onSeen() => _a.forward();
  @override
  void dispose() {
    _a.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final top = widget.max ?? widget.rows.map((r) => r.$3).reduce(math.max);
    return AnimatedBuilder(
      animation: _a,
      builder: (_, _) {
        final t = const Cubic(0.16, 1, 0.3, 1).transform(_a.value);
        return Column(children: [
          for (final (name, small, v, txt, ours) in widget.rows)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  Expanded(
                    child: Text.rich(TextSpan(children: [
                      TextSpan(text: name, style: TextStyle(fontWeight: FontWeight.w700, color: ours ? SC.o : SC.ink)),
                      if (small.isNotEmpty) TextSpan(text: '  $small', style: const TextStyle(fontSize: 11.5, color: SC.faint)),
                    ]), style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13.5)),
                  ),
                  Text(txt, style: TextStyle(fontFamily: AtcFonts.mono, fontSize: 13, fontWeight: FontWeight.w500, color: ours ? SC.o : SC.ink)),
                ]),
                const SizedBox(height: 6),
                Container(
                  height: 8,
                  decoration: BoxDecoration(color: const Color(0x0FF3EFE6), borderRadius: BorderRadius.circular(4)),
                  alignment: Alignment.centerLeft,
                  child: FractionallySizedBox(
                    widthFactor: (math.max(0.012, v / top) * t).clamp(0.0, 1.0),
                    child: Container(decoration: BoxDecoration(color: ours ? SC.o : const Color(0x59F3EFE6), borderRadius: BorderRadius.circular(4))),
                  ),
                ),
              ]),
            ),
        ]);
      },
    );
  }
}

/// A block quote of something said on the radio, with what the game made of it.
class Say extends StatelessWidget {
  const Say({super.key, required this.parts, required this.note});
  final String parts, note;
  @override
  Widget build(BuildContext context) {
    final spans = <TextSpan>[];
    final re = RegExp(r'\*([^*]+)\*');
    var at = 0;
    for (final m in re.allMatches(parts)) {
      if (m.start > at) spans.add(TextSpan(text: parts.substring(at, m.start)));
      spans.add(TextSpan(text: m.group(1), style: const TextStyle(color: SC.o, fontStyle: FontStyle.italic)));
      at = m.end;
    }
    if (at < parts.length) spans.add(TextSpan(text: parts.substring(at)));
    return Container(
      margin: const EdgeInsets.only(top: 22),
      padding: const EdgeInsets.fromLTRB(20, 18, 20, 18),
      decoration: BoxDecoration(color: SC.card, borderRadius: BorderRadius.circular(16), border: const Border(left: BorderSide(color: SC.o, width: 3))),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text.rich(TextSpan(children: [const TextSpan(text: '“'), ...spans, const TextSpan(text: '”')]), style: const TextStyle(fontFamily: SC.serif, fontSize: 20, height: 1.35, color: SC.ink)),
        const SizedBox(height: 10),
        Text(note, style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 12, height: 1.5, color: SC.muted)),
      ]),
    );
  }
}

/// The closing call to action.
Widget closer(String title, List<Widget> buttons) => Padding(
      padding: const EdgeInsets.fromLTRB(20, 70, 20, 40),
      child: Column(children: [
        Rv(child: headline(title, size: 44, align: TextAlign.center)),
        Rv(d: 1, child: Padding(padding: const EdgeInsets.only(top: 24), child: Wrap(alignment: WrapAlignment.center, spacing: 10, runSpacing: 10, children: buttons))),
      ]),
    );
