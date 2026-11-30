// Talking to the site (openatc.aeon-labs.site) from the app: plain HTTPS with dart:io, and the one cookie the site's
// reporter knows a person by (fb_id, signed by the server; kept in the app's settings so "my reports" stay mine).

import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:shared_preferences/shared_preferences.dart';

const kSiteBase = 'https://openatc.aeon-labs.site';
const kAppBuild = String.fromEnvironment('APP_VERSION', defaultValue: '2.2.0');

class SiteResponse {
  SiteResponse(this.status, this.body);
  final int status;
  final String body;
  bool get ok => status >= 200 && status < 300;
  Map<String, dynamic> get json {
    try {
      final v = jsonDecode(body);
      return v is Map<String, dynamic> ? v : const {};
    } catch (_) {
      return const {};
    }
  }
}

class SiteApi {
  SiteApi._();
  static final I = SiteApi._();
  static const _cookieKey = 'site_cookie_fb_id';
  final HttpClient _http = HttpClient()
    ..connectionTimeout = const Duration(seconds: 12)
    ..userAgent = 'OpenATC-Android/$kAppBuild';

  Future<SiteResponse> send(String method, String path, {Map<String, String> headers = const {}, Object? json, Uint8List? bytes, String? contentType, bool cookie = false}) async {
    final req = await _http.openUrl(method, Uri.parse('$kSiteBase$path')).timeout(const Duration(seconds: 15));
    headers.forEach(req.headers.set);
    if (cookie) {
      final c = (await SharedPreferences.getInstance()).getString(_cookieKey);
      if (c != null) req.headers.set('cookie', 'fb_id=$c');
    }
    Uint8List? body = bytes;
    if (json != null) {
      body = Uint8List.fromList(utf8.encode(jsonEncode(json)));
      req.headers.contentType = ContentType.json;
    } else if (contentType != null) {
      req.headers.set('content-type', contentType);
    }
    if (body != null) {
      req.contentLength = body.length;
      req.add(body);
    }
    final res = await req.close().timeout(const Duration(seconds: 60));
    if (cookie) {
      for (final c in res.cookies) {
        if (c.name == 'fb_id' && c.value.isNotEmpty) await (await SharedPreferences.getInstance()).setString(_cookieKey, c.value);
      }
    }
    final text = await res.transform(utf8.decoder).join().timeout(const Duration(seconds: 30));
    return SiteResponse(res.statusCode, text);
  }

  /// A multipart form: text fields and files (name -> (filename, content type, bytes)).
  Future<SiteResponse> form(String path, {Map<String, String> headers = const {}, Map<String, String> fields = const {}, Map<String, (String, String, Uint8List)> files = const {}}) {
    final boundary = '----openatc${DateTime.now().microsecondsSinceEpoch}';
    final b = BytesBuilder();
    void line(String s) => b.add(utf8.encode('$s\r\n'));
    fields.forEach((k, v) {
      line('--$boundary');
      line('Content-Disposition: form-data; name="$k"');
      line('');
      line(v);
    });
    files.forEach((k, f) {
      line('--$boundary');
      line('Content-Disposition: form-data; name="$k"; filename="${f.$1}"');
      line('Content-Type: ${f.$2}');
      line('');
      b.add(f.$3);
      line('');
    });
    line('--$boundary--');
    return send('POST', path, headers: headers, bytes: b.toBytes(), contentType: 'multipart/form-data; boundary=$boundary');
  }
}

/// 16-bit little-endian PCM (what the microphone streams) -> 16 kHz mono µ-law WAV, as the site's donations take
/// (8 bits a sample, half the size; the same writer as src/lib/voice/oggOpus.ts).
Uint8List mulawWav(Uint8List pcm16, {int rate = 16000}) {
  final n = pcm16.length ~/ 2, out = Uint8List(58 + n), v = ByteData.sublistView(out);
  void w(int o, String s) {
    for (var i = 0; i < s.length; i++) {
      out[o + i] = s.codeUnitAt(i);
    }
  }

  w(0, 'RIFF');
  v.setUint32(4, 50 + n, Endian.little);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 18, Endian.little);
  v.setUint16(20, 7, Endian.little);
  v.setUint16(22, 1, Endian.little);
  v.setUint32(24, rate, Endian.little);
  v.setUint32(28, rate, Endian.little);
  v.setUint16(32, 1, Endian.little);
  v.setUint16(34, 8, Endian.little);
  v.setUint16(36, 0, Endian.little);
  w(38, 'fact');
  v.setUint32(42, 4, Endian.little);
  v.setUint32(46, n, Endian.little);
  w(50, 'data');
  v.setUint32(54, n, Endian.little);
  final src = ByteData.sublistView(pcm16);
  for (var i = 0; i < n; i++) {
    out[58 + i] = _mulaw(src.getInt16(i * 2, Endian.little));
  }
  return out;
}

int _mulaw(int s16) {
  var x = (s16.clamp(-32768, 32767) * 32635 / 32768).round();
  final sign = x < 0 ? 0x80 : 0;
  if (x < 0) x = -x;
  x += 0x84;
  var exp = 7;
  for (var m = 0x4000; (x & m) == 0 && exp > 0; m >>= 1) {
    exp--;
  }
  return ~(sign | (exp << 4) | ((x >> (exp + 3)) & 0x0f)) & 0xff;
}

/// 16-bit PCM -> a plain 16-bit WAV (for a voice note on a report).
Uint8List pcmWav(Uint8List pcm16, {int rate = 16000}) {
  final n = pcm16.length, out = Uint8List(44 + n), v = ByteData.sublistView(out);
  void w(int o, String s) {
    for (var i = 0; i < s.length; i++) {
      out[o + i] = s.codeUnitAt(i);
    }
  }

  w(0, 'RIFF');
  v.setUint32(4, 36 + n, Endian.little);
  w(8, 'WAVE');
  w(12, 'fmt ');
  v.setUint32(16, 16, Endian.little);
  v.setUint16(20, 1, Endian.little);
  v.setUint16(22, 1, Endian.little);
  v.setUint32(24, rate, Endian.little);
  v.setUint32(28, rate * 2, Endian.little);
  v.setUint16(32, 2, Endian.little);
  v.setUint16(34, 16, Endian.little);
  w(36, 'data');
  v.setUint32(40, n, Endian.little);
  out.setRange(44, 44 + n, pcm16);
  return out;
}
