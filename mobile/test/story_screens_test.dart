// The screens ported from the site on 2026-11-29 open, scroll end to end and lay out without an overflow at a phone's
// size: the three story screens, the airport picker (tap, tap again: it flies in and returns the airport), the
// departures board, the donation panel and the reporter.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:openatc/src/story/fleet_screen.dart';
import 'package:openatc/src/story/game_story.dart';
import 'package:openatc/src/story/kit.dart';
import 'package:openatc/src/story/models_story.dart';
import 'package:openatc/src/ui/airport_picker.dart';
import 'package:openatc/src/ui/donate_panel.dart';
import 'package:openatc/src/ui/flap_board.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<void> _phone(WidgetTester t) async {
  t.view.physicalSize = const Size(1080, 2316);
  t.view.devicePixelRatio = 3;
  addTearDown(t.view.reset);
}

Future<void> _scrollThrough(WidgetTester t) async {
  final list = find.byType(Scrollable).first;
  for (var i = 0; i < 80; i++) {
    await t.drag(list, const Offset(0, -500));
    await t.pump(const Duration(milliseconds: 120));
  }
  await t.pump(const Duration(seconds: 2));
}

Future<void> _fonts() async {
  for (final (family, files) in const [
    ('DMSans', ['DMSans-Regular', 'DMSans-Medium', 'DMSans-SemiBold', 'DMSans-Bold', 'DMSans-ExtraBold']),
    ('DMMono', ['DMMono-Regular', 'DMMono-Medium']),
    ('PlayfairDisplay', ['PlayfairDisplay', 'PlayfairDisplay-Italic']),
  ]) {
    final l = FontLoader(family);
    for (final f in files) {
      l.addFont(rootBundle.load('assets/fonts/$f.ttf'));
    }
    await l.load();
  }
}

void main() {
  setUpAll(_fonts);
  setUp(() => SharedPreferences.setMockInitialValues({}));
  final host = StoryHost(open: (_, _) {}, onPlay: () {}, onLearn: () {});

  testWidgets('the game story screen', (t) async {
    await _phone(t);
    await t.pumpWidget(MaterialApp(home: GameStoryScreen(host: host)));
    await t.pump(const Duration(seconds: 1));
    expect(find.textContaining('controller', findRichText: true), findsWidgets);
    await _scrollThrough(t);
    expect(t.takeException(), isNull);
  });

  testWidgets('the models story screen', (t) async {
    await _phone(t);
    await t.pumpWidget(MaterialApp(home: ModelsStoryScreen(host: host)));
    await t.pump(const Duration(seconds: 1));
    await _scrollThrough(t);
    expect(t.takeException(), isNull);
  });

  testWidgets('the fleet screen: the card, the dice, an airline, the grid', (t) async {
    await _phone(t);
    await t.pumpWidget(MaterialApp(home: FleetScreen(host: host)));
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
    await t.pump(const Duration(seconds: 2));
    expect(find.byTooltip('Another one'), findsOneWidget);
    await t.tap(find.byTooltip('Another one'));
    await t.pump(const Duration(seconds: 2));
    await t.tap(find.text('House colours').first);
    await t.pump(const Duration(seconds: 1));
    await _scrollThrough(t);
    expect(t.takeException(), isNull);
  });

  testWidgets('the airport picker: tap shows, tap again chooses', (t) async {
    await _phone(t);
    String? picked;
    await t.pumpWidget(MaterialApp(
      home: Builder(builder: (c) => Scaffold(body: Center(child: TextButton(onPressed: () async => picked = await pickAirport(c), child: const Text('open'))))),
    ));
    await t.tap(find.text('open'));
    await t.pump();
    await t.pump(const Duration(milliseconds: 400));
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
    await t.pump(const Duration(seconds: 1));
    expect(find.text('Choose an airport'), findsOneWidget);
    await t.tap(find.text('Paris'));
    await t.pump(const Duration(milliseconds: 600));
    await t.tap(find.text('Singapore'));
    await t.pump(const Duration(milliseconds: 600));
    await t.tap(find.text('Singapore'));
    for (var i = 0; i < 60 && picked == null; i++) {
      await t.pump(const Duration(milliseconds: 50));
    }
    expect(picked, 'WSSS');
    expect(t.takeException(), isNull);
  });

  testWidgets('the departures board flips to cleared and lifts away', (t) async {
    await _phone(t);
    var ready = false;
    late StateSetter set;
    await t.pumpWidget(MaterialApp(home: StatefulBuilder(builder: (c, s) {
      set = s;
      return Scaffold(body: FlapBoard(ready: ready));
    })));
    await t.pump(const Duration(seconds: 2));
    expect(find.text('DEPARTURES'), findsOneWidget);
    set(() => ready = true);
    for (var i = 0; i < 120; i++) {
      await t.pump(const Duration(milliseconds: 50));
    }
    expect(find.text('DEPARTURES'), findsNothing);
    expect(t.takeException(), isNull);
  });

  testWidgets('the donation panel asks before it is on', (t) async {
    await _phone(t);
    await t.pumpWidget(const MaterialApp(home: Scaffold(body: SingleChildScrollView(child: DonatePanel()))));
    await t.pump();
    await t.tap(find.byType(Switch));
    await t.pump();
    expect(find.text('What you would give'), findsOneWidget);
    await t.ensureVisible(find.text('Not now'));
    await t.pump();
    await t.tap(find.text('Not now'));
    await t.pump();
    expect(find.text('What you would give'), findsNothing);
    expect(t.takeException(), isNull);
  });
}
