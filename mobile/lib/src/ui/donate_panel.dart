// "Help train the speech model": the web's Settings › Voice panel (src/game/Settings/DonateVoice.tsx) on the phone.
// Off by default; turning it on shows what is given and for how long, and asks first. While on: how many calls the
// server still holds, and a button that deletes them all (net/donate.dart).

import 'package:flutter/material.dart';

import '../net/donate.dart';
import '../net/site_api.dart';
import 'about_screen.dart' show openLink;
import 'theme.dart';

/// The panel as a sheet (from the game menu).
Future<void> showDonate(BuildContext context) => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AtcColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
      builder: (ctx) => SafeArea(child: SingleChildScrollView(padding: const EdgeInsets.fromLTRB(20, 18, 20, 16), child: const DonatePanel())),
    );

class DonatePanel extends StatefulWidget {
  const DonatePanel({super.key});
  @override
  State<DonatePanel> createState() => _DonatePanelState();
}

class _DonatePanelState extends State<DonatePanel> {
  final d = Donations.I;
  bool _asking = false, _busy = false;
  ({int clips, int bytes})? _held;
  String? _said;

  @override
  void initState() {
    super.initState();
    d.addListener(_changed);
    d.load().then((_) => _refresh());
  }

  @override
  void dispose() {
    d.removeListener(_changed);
    super.dispose();
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  Future<void> _refresh() async {
    if (d.state == null) {
      if (mounted) setState(() => _held = null);
      return;
    }
    final h = await d.held();
    if (mounted) setState(() => _held = h);
  }

  Future<void> _forget() async {
    setState(() => _busy = true);
    final n = await d.forget();
    if (!mounted) return;
    setState(() {
      _busy = false;
      _said = n == null ? 'Could not reach the server. Try again in a moment.' : n > 0 ? 'Deleted $n recording${n == 1 ? '' : 's'}.' : 'Nothing was held.';
      _held = (clips: 0, bytes: 0);
    });
  }

  @override
  Widget build(BuildContext context) {
    final on = d.donating, h = _held;
    final subtitle = on
        ? 'On. ${h != null ? '${h.clips} call${h.clips == 1 ? '' : 's'} held now' : 'Calls held: checking…'}, deleted after training or within 90 days.'
        : d.stale
            ? 'The terms changed: read them and agree again to go on.'
            : 'Your calls help ATC-ASR, our speech model, hear real voices better.';
    const p = TextStyle(fontSize: 13, height: 1.45, color: AtcColors.text2);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
      Wrap(alignment: WrapAlignment.spaceBetween, spacing: 10, runSpacing: 2, children: [
        const Text('HELP TRAIN THE SPEECH MODEL', style: TextStyle(fontSize: 11, letterSpacing: 1.2, fontWeight: FontWeight.w700, color: AtcColors.muted)),
        Text('Off unless you turn it on', style: AtcType.bodyMuted.copyWith(fontSize: 11.5)),
      ]),
      const SizedBox(height: 8),
      Container(
        padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
        decoration: BoxDecoration(color: AtcColors.raise, borderRadius: BorderRadius.circular(14), border: Border.all(color: AtcColors.line)),
        child: Row(children: [
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Give my radio calls', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
              const SizedBox(height: 2),
              Text(subtitle, style: const TextStyle(fontSize: 12.5, color: AtcColors.muted, height: 1.35)),
            ]),
          ),
          Switch(
            value: on || _asking,
            onChanged: (v) {
              setState(() {
                _said = null;
                _asking = v;
              });
              if (!v) d.setDonating(false);
            },
          ),
        ]),
      ),
      if (_asking && !on) ...[
        const SizedBox(height: 10),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(color: AtcColors.bg, borderRadius: BorderRadius.circular(14), border: Border.all(color: AtcColors.accent.withValues(alpha: 0.5))),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Row(children: [
              Icon(Icons.mic_rounded, size: 18, color: AtcColors.accent),
              SizedBox(width: 8),
              Text('What you would give', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
            ]),
            const SizedBox(height: 8),
            const Text('After each call you make with the talk button, the recording (compressed, about 8 kB a second) and what the game understood go to our server. Only calls this phone’s speech model heard. No name, account or IP address is stored with it.', style: p),
            const SizedBox(height: 8),
            const Text('It is used only to train our speech model, and is deleted once a training run has used it, or after 90 days at most. The trained model is published openly (CC BY-NC-SA 4.0); your recordings never are. A model cannot forget what it learned, so recordings already used for training stay in that model.', style: p),
            const SizedBox(height: 8),
            Text.rich(
              TextSpan(children: [
                const TextSpan(text: 'You can turn this off, or delete everything not yet used, at any time here. More in the '),
                WidgetSpan(
                  alignment: PlaceholderAlignment.baseline,
                  baseline: TextBaseline.alphabetic,
                  child: GestureDetector(onTap: () => openLink(context, '$kSiteBase/privacy#training'), child: const Text('privacy policy', style: TextStyle(fontSize: 13, color: AtcColors.accent, decoration: TextDecoration.underline, decorationColor: AtcColors.accent))),
                ),
                const TextSpan(text: '.'),
              ]),
              style: p,
            ),
            const SizedBox(height: 12),
            Wrap(alignment: WrapAlignment.end, crossAxisAlignment: WrapCrossAlignment.center, runSpacing: 6, children: [
              TextButton(onPressed: () => setState(() => _asking = false), child: const Text('Not now')),
              const SizedBox(width: 6),
              FilledButton.icon(
                onPressed: () async {
                  await d.setDonating(true);
                  if (mounted) setState(() => _asking = false);
                  await _refresh();
                },
                icon: const Icon(Icons.check_rounded, size: 16),
                label: const Text('I agree, give my calls'),
              ),
            ]),
          ]),
        ),
      ],
      if (d.state != null && ((h?.clips ?? 0) > 0 || on)) ...[
        const SizedBox(height: 8),
        Align(
          alignment: Alignment.centerLeft,
          child: TextButton.icon(
            onPressed: _busy ? null : _forget,
            icon: const Icon(Icons.delete_outline_rounded, size: 18, color: AtcColors.bad),
            label: Text(_busy ? 'Deleting…' : 'Delete my recordings', style: const TextStyle(color: AtcColors.bad)),
          ),
        ),
      ],
      if (_said != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(_said!, style: AtcType.bodyMuted)),
    ]);
  }
}
