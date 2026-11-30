// "On your device": the edge-model story (the web's src/game/Story/Edge.tsx), full on the models screen and short on
// the game screen. Every number is the site's: sizes from the model files, memory estimates from the model manager,
// speeds from the measured reports.

import 'package:flutter/material.dart';

import '../ui/theme.dart';
import 'kit.dart';

const _specs = [
  ('ATC-ASR', 'hears you', '110M', 136.0, 450, '0.15 s', 'for a 5 s call, on a CPU', 'ONNX Runtime Web · Web Worker', 'sherpa-onnx, native', Color(0xFF5CFFB0)),
  ('System One', 'reads you', '2M', 2.1, 15, '58 ms', 'median, 300 commands', 'Our own TypeScript engine', 'Dart port of the same engine', Color(0xFFF5933F)),
  ('Safety gate', 'checks it', 'tiny', 0.07, 1, '< 1 ms', 'per command', 'Plain JavaScript', 'Same, in the core', Color(0xFF8FB8FF)),
  ('Paradee 8M', 'answers you', '8M', 8.2, 90, '6×', 'faster than real time in a tab', 'ONNX Runtime Web', 'The phone’s own voice', Color(0xFFE7A6FF)),
];
final _totalMb = _specs.fold<double>(0, (a, m) => a + m.$4), _totalRam = _specs.fold<int>(0, (a, m) => a + m.$5);

const _sizeRows = [
  ('Hearing the radio', [('Whisper large-v3-turbo', '809M · 17.7% words wrong', 1620.0, false), ('Whisper small', '244M · 17.5% words wrong', 484.0, false), ('ATC-ASR (ours)', '110M · 3.2% words wrong', 136.0, true)]),
  ('Reading the command', [('0.8B model, fine-tuned (we tried it)', 'needs a GPU or a server', 1600.0, false), ('LFM2.5 230M, fine-tuned', 'the same: a cloud path', 460.0, false), ('System One (ours)', '2M · runs in the tab', 2.1, true)]),
];

const _how = [
  ('int8', 'Weights stored as 8-bit integers: four times smaller, and the command model keeps 95.0% exact (95.3% at full precision).'),
  ('0 runtimes', 'The command model runs on our own 440-line transformer. No ONNX, no GPU, nothing to install.'),
  ('1,349 tokens', 'Its own vocabulary, where every ATC word is a single piece. Short sequences mean fast answers on any CPU.'),
  ('Rules first', 'Most calls are read by rules that cost nothing. The model only wakes when the rules cannot read the sentence.'),
  ('Off the main thread', 'Speech decodes away from the screen, so the radar never stutters while you talk.'),
  ('Download once', 'Models sit in the browser’s cache or the app’s files. After that, no connection needed.'),
  ('2M ≈ 26M', 'We trained 2M, 11M and 26M versions: within 2 points of each other. Better data moved accuracy 37 points. Size did not.'),
  ('One model, two homes', 'The same files run in a browser tab and natively on a phone. Nothing is retrained for either.'),
];

String fmtMB(double v) => v >= 1000 ? '${(v / 1000).toStringAsFixed(1)} GB' : v >= 10 ? '${v.round()} MB' : '${v.toStringAsFixed(1)} MB';

class EdgeSection extends StatelessWidget {
  const EdgeSection({super.key, this.short = false, this.onMore});
  final bool short;
  final VoidCallback? onMore;

  @override
  Widget build(BuildContext context) => Section(
        eyebrow: 'Edge AI · on your device',
        title: 'No cloud. No GPU. *The AI runs on your phone.*',
        lead: 'Every model that hears you, reads you, checks you and answers you runs where you are: on this phone, or in a browser tab. ${_totalMb.round()} MB for all of them, downloaded once, then working without a connection. Your voice stays on the phone.',
        rule: true,
        children: [
          Rv(d: 2, child: _Stage()),
          Metrics(items: [
            (Count(_totalMb.roundToDouble(), suf: ' MB'), 'every model the game uses, together, int8'),
            (const Count(2, suf: ' MB'), 'the command model: about the size of one phone photo'),
            (const Count(58, suf: ' ms'), 'to turn your words into a command, on the phone’s CPU'),
            (const Count(0), 'GPUs, API keys or servers needed to understand you'),
          ]),
          if (!short) ...[
            sub('Each model, as it runs on your device'),
            for (var i = 0; i < _specs.length; i++) Rv(d: i, child: _Spec(_specs[i])),
            sub('A speck next to the general models'),
            for (final (group, rows) in _sizeRows) ...[
              Padding(padding: const EdgeInsets.only(top: 10, bottom: 12), child: Text(group, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 15, fontWeight: FontWeight.w700, color: SC.ink))),
              Bars(rows: [for (final (n, s, v, o) in rows) (n, s, v, fmtMB(v), o)]),
              Text('${(rows.first.$3 / rows.last.$3).toStringAsFixed(0)}× smaller than the biggest here', style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 12, color: SC.o)),
            ],
            fine('Download size at the precision each model ships in (ours int8, the others fp16). Words wrong measured on the same 211 real controller transmissions.'),
            sub('Everything loaded at once'),
            const Rv(child: _Memory()),
            fine('Memory is an estimate: the weights plus each runtime’s working set.'),
            sub('How it got this small'),
            for (var i = 0; i < _how.length; i++)
              Rv(
                d: i % 4,
                child: Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(color: SC.card, borderRadius: BorderRadius.circular(16), border: Border.all(color: SC.line)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(_how[i].$1, style: const TextStyle(fontFamily: SC.serif, fontSize: 22, color: SC.o)),
                    const SizedBox(height: 6),
                    Text(_how[i].$2, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 14, height: 1.5, color: SC.muted)),
                  ]),
                ),
              ),
            fine('Speech runs on the device by default, on a phone and in a browser. On the phone the speech model downloads once; the command model and the safety gate are inside the app.'),
          ],
          if (short && onMore != null) ctas([Btn('How the models fit on a phone →', onTap: onMore, ghost: true)]),
        ],
      );
}

class _Stage extends StatelessWidget {
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 28),
        child: Column(children: [
          SizedBox(
            height: 300,
            child: Stack(clipBehavior: Clip.none, alignment: Alignment.center, children: [
              const Positioned(left: -6, top: 30, child: PhoneShot('assets/story/app-play.webp', tilt: -5, width: 140)),
              const Positioned(right: -6, top: 10, child: PhoneShot('assets/story/app-voice.webp', tilt: 4, width: 140)),
              Positioned(
                bottom: 6,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
                  decoration: BoxDecoration(color: const Color(0xF0141418), borderRadius: BorderRadius.circular(999), border: Border.all(color: SC.line)),
                  child: const Row(mainAxisSize: MainAxisSize.min, children: [
                    Icon(Icons.airplanemode_active_rounded, size: 16, color: SC.o),
                    SizedBox(width: 8),
                    Text.rich(TextSpan(children: [TextSpan(text: 'Airplane mode  '), TextSpan(text: 'still talking', style: TextStyle(fontWeight: FontWeight.w700, color: SC.ink))]), style: TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, color: SC.muted)),
                  ]),
                ),
              ),
            ]),
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(color: const Color(0xF0101014), borderRadius: BorderRadius.circular(16), border: Border.all(color: SC.line)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Container(width: 7, height: 7, decoration: const BoxDecoration(color: Color(0xFF5CFFB0), shape: BoxShape.circle)),
                const SizedBox(width: 8),
                const Text('RUNNING ON THIS DEVICE', style: TextStyle(fontFamily: AtcFonts.mono, fontSize: 11, letterSpacing: 1.4, color: SC.muted)),
                const Spacer(),
                const Icon(Icons.cloud_off_rounded, size: 16, color: Color(0xFFFF6B6B)),
              ]),
              const SizedBox(height: 10),
              for (final m in _specs)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 5),
                  child: Row(children: [
                    Container(width: 3, height: 18, color: m.$10),
                    const SizedBox(width: 10),
                    SizedBox(width: 92, child: Text(m.$1, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13.5, fontWeight: FontWeight.w700, color: SC.ink))),
                    Expanded(child: Text(m.$2, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, color: SC.muted))),
                    Text(fmtMB(m.$4), style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 12, color: SC.ink)),
                    SizedBox(width: 58, child: Text(m.$6, textAlign: TextAlign.right, style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 11.5, color: SC.faint))),
                  ]),
                ),
            ]),
          ),
        ]),
      );
}

class _Spec extends StatelessWidget {
  const _Spec(this.m);
  final (String, String, String, double, int, String, String, String, String, Color) m;
  @override
  Widget build(BuildContext context) {
    Widget num(String v, String l) => Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(v, style: const TextStyle(fontFamily: SC.serif, fontSize: 22, color: SC.ink)),
            const SizedBox(height: 2),
            Text(l, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 11.5, height: 1.3, color: SC.faint)),
          ]),
        );
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: m.$10.withValues(alpha: 0.06), borderRadius: BorderRadius.circular(16), border: Border.all(color: m.$10.withValues(alpha: 0.25))),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
          Text(m.$1, style: TextStyle(fontFamily: SC.serif, fontSize: 24, color: m.$10)),
          const SizedBox(width: 10),
          Text('${m.$3} · ${m.$2}', style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 12, color: SC.muted)),
        ]),
        const SizedBox(height: 14),
        Row(crossAxisAlignment: CrossAxisAlignment.start, children: [num(fmtMB(m.$4), 'download'), num('~${m.$5} MB', 'memory'), num(m.$6, m.$7)]),
        const SizedBox(height: 14),
        Row(children: [const Icon(Icons.laptop_rounded, size: 14, color: SC.faint), const SizedBox(width: 6), Expanded(child: Text(m.$8, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, color: SC.muted)))]),
        const SizedBox(height: 4),
        Row(children: [const Icon(Icons.phone_android_rounded, size: 14, color: SC.faint), const SizedBox(width: 6), Expanded(child: Text(m.$9, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, color: SC.muted)))]),
      ]),
    );
  }
}

class _Memory extends StatelessWidget {
  const _Memory();
  @override
  Widget build(BuildContext context) {
    const phone = 6000;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Text.rich(TextSpan(children: [
        const TextSpan(text: 'A 6 GB phone’s memory: all four models, about '),
        TextSpan(text: '$_totalRam MB', style: const TextStyle(fontWeight: FontWeight.w700, color: SC.ink)),
        TextSpan(text: ', ${(_totalRam / phone * 100).round()}%'),
      ]), style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13.5, color: SC.muted)),
      const SizedBox(height: 10),
      Container(
        height: 18,
        decoration: BoxDecoration(color: const Color(0x0FF3EFE6), borderRadius: BorderRadius.circular(6), border: Border.all(color: SC.line)),
        clipBehavior: Clip.antiAlias,
        child: LayoutBuilder(builder: (_, box) => Row(children: [for (final m in _specs) Container(width: box.maxWidth * m.$5 / phone, color: m.$10)])),
      ),
      const SizedBox(height: 10),
      Wrap(spacing: 14, runSpacing: 6, children: [
        for (final m in _specs)
          Row(mainAxisSize: MainAxisSize.min, children: [
            Container(width: 8, height: 8, decoration: BoxDecoration(color: m.$10, shape: BoxShape.circle)),
            const SizedBox(width: 6),
            Text('${m.$1} ~${m.$5} MB', style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12, color: SC.muted)),
          ]),
      ]),
    ]);
  }
}
