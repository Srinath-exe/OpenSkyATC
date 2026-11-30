// "Report a problem" on the phone (the web's src/feedback/Reporter.tsx, made for a thumb): what went wrong in your
// words, a screenshot of the screen you were on (taken the moment you opened this), and a voice note if typing is a
// pain. Sent to the same inbox as the site's reports, with the shift and its last radio lines attached.

import 'dart:async';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';

import '../audio/mic.dart';
import '../net/report.dart';
import '../net/site_api.dart';
import 'theme.dart';

/// Wraps the app so a report can take a picture of what is on the screen.
final GlobalKey kShotKey = GlobalKey(debugLabel: 'screen');

Future<Uint8List?> _shot() async {
  try {
    final b = kShotKey.currentContext?.findRenderObject() as RenderRepaintBoundary?;
    if (b == null) return null;
    final img = await b.toImage(pixelRatio: 1.5);
    final data = await img.toByteData(format: ui.ImageByteFormat.png);
    img.dispose();
    return data?.buffer.asUint8List();
  } catch (_) {
    return null;
  }
}

/// Opens the reporter for [screen] ("game", "landing"...). The screenshot is taken first, before the sheet covers it.
Future<void> showReport(BuildContext context, {required String screen}) async {
  final png = await _shot();
  if (!context.mounted) return;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: AtcColors.surface,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(20))),
    builder: (_) => _ReportSheet(screen: screen, png: png),
  );
}

class _ReportSheet extends StatefulWidget {
  const _ReportSheet({required this.screen, required this.png});
  final String screen;
  final Uint8List? png;
  @override
  State<_ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends State<_ReportSheet> {
  final _text = TextEditingController();
  String _kind = 'BUG';
  bool _withShot = true, _sending = false, _recording = false;
  Uint8List? _voice;
  String? _error;
  RecordMic? _mic;
  final _rec = BytesBuilder();
  Timer? _limit;
  final _started = Stopwatch();

  @override
  void dispose() {
    _limit?.cancel();
    unawaited(_mic?.dispose());
    _text.dispose();
    super.dispose();
  }

  double get _voiceSec => (_voice?.length ?? 0) / 32000;

  Future<void> _toggleVoice() async {
    if (_recording) {
      _limit?.cancel();
      await _mic?.close();
      setState(() {
        _recording = false;
        _voice = _rec.takeBytes();
      });
      return;
    }
    final mic = _mic ??= RecordMic(warmFor: Duration.zero, preRoll: Duration.zero);
    if (!await mic.ensurePermission()) {
      setState(() => _error = 'Microphone permission is off. Allow it in Settings > Apps > OpenATC > Permissions.');
      return;
    }
    _rec.clear();
    HapticFeedback.lightImpact();
    await mic.open((pcm) {
      if (_rec.length < 60 * 32000) _rec.add(pcm);
    });
    _started
      ..reset()
      ..start();
    setState(() {
      _recording = true;
      _voice = null;
      _error = null;
    });
    _limit = Timer(const Duration(seconds: 60), () {
      if (_recording) _toggleVoice();
    });
  }

  Future<void> _send() async {
    if (_recording) await _toggleVoice();
    if (_text.text.trim().isEmpty && _voice == null) {
      setState(() => _error = 'Say what went wrong: type a line or record a voice note.');
      return;
    }
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      final files = [
        if (_withShot && widget.png != null) ReportFile(kind: 'SCREENSHOT', name: 'screen.png', type: 'image/png', bytes: widget.png!),
        if (_voice != null && _voice!.length > 3200) ReportFile(kind: 'VOICE', name: 'voice-${_voiceSec.round()}s.wav', type: 'audio/wav', bytes: pcmWav(_voice!), seconds: _voiceSec),
      ];
      final n = await Reports.I.send(body: _text.text, kind: _kind, screen: widget.screen, files: files);
      if (!mounted) return;
      final messenger = ScaffoldMessenger.of(context);
      Navigator.of(context).pop();
      messenger.showSnackBar(SnackBar(content: Text('Thanks. Report #$n is with us.')));
    } catch (e) {
      if (mounted) {
        setState(() {
          _sending = false;
          _error = e is String ? e : 'Could not send it. Check the connection and try again.';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final inset = MediaQuery.viewInsetsOf(context).bottom;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(20, 18, 20, 12 + inset),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            const Text('Report a problem', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
            const SizedBox(height: 4),
            const Text('It goes to the people who make OpenATC, with the shift you are in and its last radio lines. No name or account.', style: TextStyle(color: AtcColors.muted, fontSize: 13, height: 1.35)),
            const SizedBox(height: 14),
            SegmentedButton<String>(
              segments: const [
                ButtonSegment(value: 'BUG', label: Text('Something broke'), icon: Icon(Icons.bug_report_outlined)),
                ButtonSegment(value: 'CHANGE', label: Text('An idea'), icon: Icon(Icons.lightbulb_outline_rounded)),
              ],
              selected: {_kind},
              showSelectedIcon: false,
              onSelectionChanged: (s) => setState(() => _kind = s.first),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _text,
              minLines: 3,
              maxLines: 6,
              maxLength: 4000,
              textCapitalization: TextCapitalization.sentences,
              decoration: const InputDecoration(hintText: 'What happened, and what did you expect?', border: OutlineInputBorder(), counterText: ''),
            ),
            const SizedBox(height: 12),
            Row(children: [
              if (widget.png != null)
                GestureDetector(
                  onTap: () => setState(() => _withShot = !_withShot),
                  child: Stack(children: [
                    Container(
                      width: 64,
                      height: 110,
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(10), border: Border.all(color: _withShot ? AtcColors.accent : AtcColors.line, width: _withShot ? 2 : 1)),
                      clipBehavior: Clip.antiAlias,
                      child: Opacity(opacity: _withShot ? 1 : 0.35, child: Image.memory(widget.png!, fit: BoxFit.cover)),
                    ),
                    Positioned(right: 4, top: 4, child: Icon(_withShot ? Icons.check_circle_rounded : Icons.circle_outlined, size: 18, color: _withShot ? AtcColors.accent : AtcColors.muted)),
                  ]),
                ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  if (widget.png != null) Text(_withShot ? 'Screenshot attached (tap to leave it out)' : 'No screenshot', style: const TextStyle(fontSize: 12.5, color: AtcColors.muted)),
                  const SizedBox(height: 8),
                  OutlinedButton.icon(
                    onPressed: _sending ? null : _toggleVoice,
                    icon: Icon(_recording ? Icons.stop_rounded : Icons.mic_none_rounded, color: _recording ? AtcColors.bad : null),
                    label: Text(_recording ? 'Stop (up to 60 s)' : _voice != null ? 'Voice note ${_voiceSec.toStringAsFixed(0)} s · record again' : 'Add a voice note'),
                  ),
                ]),
              ),
            ]),
            if (_error != null) Padding(padding: const EdgeInsets.only(top: 10), child: Text(_error!, style: const TextStyle(color: AtcColors.bad, fontSize: 13))),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: _sending ? null : _send,
              style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 14)),
              icon: _sending ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.send_rounded),
              label: Text(_sending ? 'Sending…' : 'Send report'),
            ),
          ]),
        ),
      ),
    );
  }
}
