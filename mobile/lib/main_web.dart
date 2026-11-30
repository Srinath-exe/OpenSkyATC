// The browser preview of the phone app (flutter run -d web-server -t lib/main_web.dart): the same app as main.dart, with
// no Mapbox token, no files and no downloads (a browser has no app folder): the speech model stays "not installed",
// commands are typed, and the map is the flat web drawing (airport_map_web.dart). The phone build uses main.dart.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'main.dart';
import 'src/audio/sfx.dart';
import 'src/game/fleet.dart';
import 'src/game/game_controller.dart';
import 'src/models/downloader.dart';
import 'src/models/manifest.dart';
import 'src/models/updates.dart';

/// Stand-ins for the phone's model folder and network client: every use fails, as if offline.
class _NoDir implements Directory {
  @override
  String get path => '/web';
  @override
  dynamic noSuchMethod(Invocation i) => throw UnsupportedError('no files in the web preview');
}

class _NoHttp implements HttpClient {
  @override
  Duration? connectionTimeout;
  @override
  dynamic noSuchMethod(Invocation i) => throw UnsupportedError('no downloads in the web preview');
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final manifest = ModelManifest.parse(await rootBundle.loadString('assets/stt_models.json'));
  final downloader = ModelDownloader(root: _NoDir(), client: _NoHttp());
  final updates = ModelUpdates(downloader: downloader, bundled: manifest.activeModel, client: _NoHttp());
  try {
    await updates.load();
  } catch (_) {/* nothing installed */}
  final fleet = await Fleet.load();
  final config = await ShiftConfig.load();
  Sfx.I.bed(Bed.home);
  Sfx.I.init();
  runApp(OpenAtcApp(updates: updates, downloader: downloader, fleet: fleet, config: config));
}
