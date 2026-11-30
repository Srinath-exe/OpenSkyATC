// Plays the game and the tutorial on the host and photographs each screen (the Mapbox map is a stand-in: it needs a
// GPU), collecting layout errors: RENDER=/dir LIBQUICKJSC_TEST_PATH=... flutter test test/render/game_render_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:openatc/src/game/fleet.dart';
import 'package:openatc/src/game/game_controller.dart';
import 'package:openatc/src/game/flat_map.dart';
import 'package:openatc/src/game/game_screen.dart';
import 'package:openatc/src/ui/theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> _font(String family, List<String> files) async {
  final l = FontLoader(family);
  for (final f in files) {
    l.addFont(File(f).readAsBytes().then((b) => b.buffer.asByteData()));
  }
  await l.load();
}

void main() {
  final out = Platform.environment['RENDER'];
  for (final icao in ['KSFO', 'WSSS']) {
    testWidgets('the app own map when Mapbox refuses ($icao)', (t) async {
      if (out == null) return;
      const m = '/opt/flutter/bin/cache/artifacts/material_fonts';
      final msg = t.binding.defaultBinaryMessenger;
      for (final ch in ['flutter_tts', 'xyz.luan/audioplayers', 'xyz.luan/audioplayers.global', 'plugins.flutter.io/path_provider', 'com.llfbandit.record/messages', 'xyz.luan/audioplayers.global/events']) {
        msg.setMockMethodCallHandler(MethodChannel(ch), (c) async => c.method.contains('Directory') ? Directory.systemTemp.path : null);
      }
      SharedPreferences.setMockInitialValues({});
      // the sound plugins have no host here (as in game_render_test): their channel errors are not the map's
      final old = FlutterError.onError;
      FlutterError.onError = (d) { if (d.library != 'services library') old?.call(d); };
      addTearDown(() => FlutterError.onError = old);
      await t.runAsync(() async {
        await _font('Roboto', ['$m/Roboto-Regular.ttf', '$m/Roboto-Bold.ttf', '$m/Roboto-Medium.ttf', '$m/Roboto-Black.ttf']);
        await _font('DMSans', ['assets/fonts/DMSans-Regular.ttf', 'assets/fonts/DMSans-Medium.ttf', 'assets/fonts/DMSans-SemiBold.ttf', 'assets/fonts/DMSans-Bold.ttf', 'assets/fonts/DMSans-ExtraBold.ttf']);
        await _font('DMMono', ['assets/fonts/DMMono-Regular.ttf', 'assets/fonts/DMMono-Medium.ttf']);
        await _font('MaterialIcons', ['$m/MaterialIcons-Regular.otf']);
      });
      t.view.physicalSize = const Size(360 * 3, 780 * 3);
      t.view.devicePixelRatio = 3;
      final fleet = Fleet.fromJson(<String, dynamic>{'pairs': <String, dynamic>{}, 'types': {'B738': 'x.glb'}, 'len': <String, dynamic>{}});
      final key = GlobalKey();
      Future<void> shot(String name) async {
        for (var i = 0; i < 6; i++) {
          await t.pump(const Duration(milliseconds: 100));
        }
        final img = await t.runAsync(() async {
          final b = key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
          final im = await b.toImage(pixelRatio: 1.5);
          return (await im.toByteData(format: ui.ImageByteFormat.png))!.buffer.asUint8List();
        });
        File('$out/$name.png').writeAsBytesSync(img!);
      }

      final g = GameController(config: ShiftConfig(icao: icao, voices: false));
      await t.runAsync(() => g.start());
      await t.runAsync(() => g.debugStopLoop());
      expect(g.loadError, isNull);
      await t.pumpWidget(RepaintBoundary(
        key: key,
        child: MaterialApp(theme: atcTheme(), debugShowCheckedModeBanner: false, home: GameScreen(game: g, fleet: fleet, onLeave: () {}, onSpeechModel: () {}, mapOverride: FlatAirportMap(game: g, reason: 'Mapbox is over its usage limit', onTapAircraft: g.select))),
      ));
      await t.runAsync(() async => g.debugAdvance(150));
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 600)));
      await shot('flat-$icao');
      final mine = g.frame?.aircraft.where((a) => a.onGround).firstOrNull ?? g.frame?.aircraft.firstOrNull;
      expect(mine, isNotNull);
      g.select(mine!.id);
      await t.runAsync(() async => g.debugAdvance(2));
      await shot('flat-$icao-picked');
      g.dispose();
    });
  }
}
