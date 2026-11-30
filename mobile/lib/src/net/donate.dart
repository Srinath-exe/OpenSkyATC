// "Help train the speech model" on the phone: the app's half of the site's voice donations (the web's
// src/lib/voice/donate.ts; the server: /api/voice/donate, src/lib/donations/store.ts). Off until the player turns it
// on and agrees. Then each push-to-talk call the phone's speech model heard goes up as a µ-law WAV with what the game
// made of it. The app keeps a random donor id and a secret; with them the player can see how many calls are held and
// delete them all. Fire and forget: a failed upload never touches play.

import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'site_api.dart';

/// Must equal CONSENT_VERSION on the server: a new consent text asks again.
const kDonateConsent = '2026-11-28';

class DonorState {
  DonorState({required this.on, required this.consent, required this.id, required this.token, required this.since});
  final bool on;
  final String consent, id, token, since;
  Map<String, dynamic> toJson() => {'on': on, 'consent': consent, 'id': id, 'token': token, 'since': since};
  static DonorState? fromJson(Object? j) => j is Map && j['id'] is String
      ? DonorState(on: j['on'] == true, consent: '${j['consent'] ?? ''}', id: j['id'] as String, token: '${j['token'] ?? ''}', since: '${j['since'] ?? ''}')
      : null;
  DonorState off() => DonorState(on: false, consent: consent, id: id, token: token, since: since);
}

class Donations extends ChangeNotifier {
  Donations._();
  static final I = Donations._();
  static const _key = 'atc-voice-donate';
  DonorState? state;
  bool _loaded = false;
  int _inFlight = 0;

  bool get donating => state != null && state!.on && state!.consent == kDonateConsent;
  /// They agreed to an older text: off, and the panel asks again.
  bool get stale => state != null && state!.on && state!.consent != kDonateConsent;

  Future<void> load() async {
    if (_loaded) return;
    _loaded = true;
    try {
      state = DonorState.fromJson(jsonDecode((await SharedPreferences.getInstance()).getString(_key) ?? 'null'));
    } catch (_) {}
    notifyListeners();
  }

  Future<void> _save(DonorState? s) async {
    state = s;
    final p = await SharedPreferences.getInstance();
    if (s == null) {
      await p.remove(_key);
    } else {
      await p.setString(_key, jsonEncode(s.toJson()));
    }
    notifyListeners();
  }

  static String _b64(int n) {
    final r = Random.secure();
    return base64Url.encode(List<int>.generate(n, (_) => r.nextInt(256))).replaceAll('=', '');
  }

  /// On (the player agreed to [kDonateConsent]) or off. Off keeps the id, so what was sent can still be deleted.
  Future<void> setDonating(bool on) async {
    await load();
    final s = state;
    if (on) {
      await _save(DonorState(on: true, consent: kDonateConsent, id: s?.id ?? 'd${_b64(18)}', token: s?.token ?? _b64(32), since: s?.since ?? DateTime.now().toUtc().toIso8601String()));
    } else if (s != null) {
      await _save(s.off());
    }
  }

  Map<String, String> _headers(DonorState s) => {'x-donor': s.id, 'x-donor-token': s.token, 'x-consent': s.consent};

  /// How many of this phone's calls the server still holds (null: could not ask).
  Future<({int clips, int bytes})?> held() async {
    await load();
    final s = state;
    if (s == null) return (clips: 0, bytes: 0);
    try {
      final r = await SiteApi.I.send('GET', '/api/voice/donate', headers: _headers(s));
      if (!r.ok) return null;
      return (clips: (r.json['clips'] as num?)?.toInt() ?? 0, bytes: (r.json['bytes'] as num?)?.toInt() ?? 0);
    } catch (_) {
      return null;
    }
  }

  /// "Delete my recordings": everything not yet deleted, and a fresh id next time. Null: could not reach the server.
  Future<int?> forget() async {
    await load();
    final s = state;
    if (s == null) return 0;
    try {
      final r = await SiteApi.I.send('DELETE', '/api/voice/donate', headers: _headers(s));
      if (!r.ok) return null;
      await _save(null);
      return (r.json['deleted'] as num?)?.toInt() ?? 0;
    } catch (_) {
      return null;
    }
  }

  /// Give one call (when the player is donating): 0.4 to 20 s of 16 kHz mono 16-bit PCM.
  Future<void> give(Uint8List? pcm16, {required String model, String? icao, String? heard, String? line, bool ok = false, bool sayAgain = false}) async {
    await load();
    final s = state;
    if (!donating || s == null || pcm16 == null) return;
    final sec = pcm16.length / 2 / 16000;
    if (sec < 0.4 || sec > 20 || _inFlight > 3) return;
    _inFlight++;
    try {
      final wav = mulawWav(pcm16);
      final meta = {'engine': 'phone', 'model': model, 'icao': icao ?? '', 'heard': heard ?? '', 'line': line ?? '', 'ok': ok, 'sayAgain': sayAgain, 'sec': sec, 'codec': 'mulaw', 'app': 'android-$kAppBuild'};
      final r = await SiteApi.I.form('/api/voice/donate', headers: _headers(s), fields: {'meta': jsonEncode(meta)}, files: {'audio': ('call.wav', 'audio/wav', wav)});
      // (the consent text has changed since: off until the player agrees to the new one)
      if (r.status == 409) await _save(s.off());
    } catch (_) {
      // offline: this call is not given
    } finally {
      _inFlight--;
    }
  }
}
