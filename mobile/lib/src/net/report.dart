// Reports from the app to the site's in-app reporter (/api/feedback, src/lib/feedback/handler.ts): a person's note with
// a screenshot and a voice note, made the way the web's outbox makes them (src/feedback/transport.ts): create the
// report, send each file in pieces, then submit. And crash reports (/api/report, kind 'error'), as src/lib/report.ts
// sends them from the site: each distinct message once per run, at most 8. No audio but a voice note the person records.

import 'dart:async';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'site_api.dart';

class ReportFile {
  ReportFile({required this.kind, required this.name, required this.type, required this.bytes, this.seconds});
  final String kind, name, type; // kind: SCREENSHOT, VOICE
  final Uint8List bytes;
  final double? seconds;
}

String _uuid() {
  final r = Random.secure(), b = List<int>.generate(16, (_) => r.nextInt(256));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  final h = b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();
  return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
}

/// What the app was doing, for a report or a crash: the screen, the shift and its last radio lines.
typedef ReportContext = FutureOr<Map<String, dynamic>> Function();

class Reports {
  Reports._();
  static final I = Reports._();
  static const _h = {'x-feedback': '1'};

  /// Set by the game while a shift is open.
  ReportContext? game;

  Future<Map<String, dynamic>> context(String screen) async {
    Map<String, dynamic> g = const {};
    try {
      g = await (game?.call() ?? const <String, dynamic>{});
    } catch (_) {}
    return {
      'screen': screen,
      'app': 'android-$kAppBuild',
      'platform': '${Platform.operatingSystem} ${Platform.operatingSystemVersion}',
      'locale': Platform.localeName,
      ...g,
    };
  }

  /// Sends one report. Its number, or throws with what went wrong (in words a person can act on).
  Future<int> send({required String body, required String kind, required String screen, List<ReportFile> files = const []}) async {
    final ctx = await context(screen);
    final r = await SiteApi.I.send('POST', '/api/feedback/reports', headers: _h, cookie: true, json: {
      'client_id': _uuid(),
      'body': body.trim().isEmpty ? null : body.trim(),
      'kind': kind,
      'mode': files.any((f) => f.kind == 'SCREENSHOT') ? 'screenshot' : null,
      'page_title': 'Android app · $screen',
      'route': 'app:$screen',
      'url': 'app://openatc/$screen',
      'app_version': 'android-$kAppBuild',
      'context': ctx,
    });
    if (r.status == 429) throw 'Too many reports this hour. Try again later.';
    if (!r.ok) throw r.json['error'] ?? 'The site did not take it (HTTP ${r.status}).';
    final n = (r.json['number'] as num).toInt();
    final failed = <String>[];
    for (final f in files) {
      try {
        await _upload(n, f);
      } catch (_) {
        failed.add(f.name);
      }
    }
    await SiteApi.I.send('POST', '/api/feedback/reports/$n/submit', headers: _h, cookie: true, json: {'failed_files': failed});
    return n;
  }

  Future<void> _upload(int n, ReportFile f) async {
    final s = await SiteApi.I.send('POST', '/api/feedback/reports/$n/files', headers: _h, cookie: true, json: {
      'client_file_id': _uuid(),
      'kind': f.kind,
      'size': f.bytes.length,
      'content_type': f.type,
      'name': f.name,
      'seconds': f.seconds,
    });
    if (!s.ok) throw 'file refused: ${s.status}';
    if (s.json['done'] == true) return;
    final id = s.json['id'] as String, chunk = (s.json['chunk'] as num?)?.toInt() ?? 4 << 20;
    var have = (s.json['have'] as num?)?.toInt() ?? 0;
    for (var tries = 0; have < f.bytes.length && tries < 200; tries++) {
      final end = min(have + chunk, f.bytes.length);
      final p = await SiteApi.I.send('PUT', '/api/feedback/reports/$n/files/$id?offset=$have', headers: _h, cookie: true, bytes: Uint8List.sublistView(f.bytes, have, end), contentType: 'application/octet-stream');
      if (!p.ok) throw 'piece refused: ${p.status}';
      have = (p.json['have'] as num?)?.toInt() ?? end;
    }
    final d = await SiteApi.I.send('POST', '/api/feedback/reports/$n/files/$id/done', headers: _h, cookie: true, json: const {});
    if (!d.ok) throw 'file not finished: ${d.status}';
  }

  // ── crashes ──
  final Set<String> _seen = {};

  void crash(Object error, StackTrace? stack, {String where = 'app'}) {
    final message = '$error';
    if (message.isEmpty || _seen.contains(message) || _seen.length >= 8) return;
    // the network going away is not a crash
    if (RegExp(r'SocketException|HandshakeException|Connection (closed|reset)|TimeoutException').hasMatch(message)) return;
    _seen.add(message);
    unawaited(() async {
      try {
        await SiteApi.I.send('POST', '/api/report', json: {
          'kind': 'error',
          'message': message.length > 500 ? message.substring(0, 500) : message,
          'stack': stack == null ? null : '$stack'.substring(0, min(3000, '$stack'.length)),
          'where': where,
          ...await context(where),
        });
      } catch (_) {}
    }());
  }
}
