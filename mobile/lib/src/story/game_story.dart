// "The game" (the web's /game, src/game/Story/GamePage.tsx): what OpenATC is, what it runs by itself, how one spoken
// call travels, the phone app, and everything it is built with.

import 'package:flutter/material.dart';

import '../ui/about_screen.dart' show openLink;
import '../ui/theme.dart';
import 'edge.dart';
import 'kit.dart';

const kCall = [
  ('You speak', 'Hold push to talk and say the clearance the way a controller would.', 'mic · 16 kHz'),
  ('Hearing it', 'Speech to text, fine-tuned on air traffic speech.', 'ATC-ASR · 110M'),
  ('Reading it', 'Rules first; a 2M model only when the rules cannot.', 'System One · 2M'),
  ('Checking it', 'Send it, ask you to confirm, or "say again".', 'safety gate · <1 ms'),
  ('Flying it', 'The game engine turns one typed command into flight.', 'engine'),
  ('Answering', 'The pilot reads it back in a synthetic voice.', 'pilot voice'),
];

const _auto = [
  ('01', 'The other seats are covered', 'Work one seat and an AI controller runs the other around you: arrivals sequenced with wake spacing, departures released, frequencies handed over.', 'auto mode'),
  ('02', 'Pilots who think', 'Each crew remembers what it was told, questions instructions that conflict, and speaks up when a taxi route is too tight for the aircraft, offering the one it planned.', 'pilot brain · taxi talk-back'),
  ('03', 'Holding, flown properly', 'Direct, teardrop and parallel entries from the heading at the fix, the wind flown out, stacks 1,000 ft apart with an expect-further-clearance time.', 'holds'),
  ('04', 'A radio that feels alive', 'Calls stepped on, similar callsigns, ride reports, a storm deviation, the odd mayday, and voices that tighten under stress.', 'crew life'),
  ('05', 'Mistakes that explain themselves', 'When a clearance is wrong the game names the exact part and how to fix it, instead of a code.', 'explain'),
  ('06', 'Every stand checked', 'A gate lab drives every pushback and taxi route at each airport, so no aircraft gets a route it cannot fly.', 'gate lab'),
];

const _stack = [
  ('The game', Color(0xFFF5933F), [('TypeScript', null), ('Next.js', null), ('React', null), ('three.js', '3D aircraft, sky, weather'), ('Mapbox GL', 'the world map'), ('WebAssembly', 'pilot voice in the tab')]),
  ('The models', Color(0xFF8FB8FF), [('PyTorch', null), ('Hugging Face TRL / PEFT', null), ('ONNX Runtime', 'in the browser'), ('sherpa-onnx', 'on the phone'), ('vLLM', 'serving tests'), ('Python', null), ('NumPy', null)]),
  ('The phone', Color(0xFF9BE3A6), [('Flutter', null), ('Dart', null), ('QuickJS', 'the same game core'), ('Mapbox Maps SDK', null), ('sherpa-onnx', 'speech on the device')]),
  ('Testing and running it', Color(0xFFE6B3FF), [('Playwright', 'end-to-end'), ('Vitest', null), ('Wire simulator', '10 shifts in ~40 s'), ('Node.js', null), ('nginx', null), ('Linux', null), ('GitHub', null)]),
];

const kRepo = 'https://github.com/Srinath-exe/OpenSkyATC';

class GameStoryScreen extends StatelessWidget {
  const GameStoryScreen({super.key, required this.host});
  final StoryHost host;

  @override
  Widget build(BuildContext context) => StoryScaffold(page: StoryPage.game, host: host, children: [
        // the hero
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 34, 20, 0),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Rv(child: _E('The game')),
            Rv(d: 1, child: headline('You are the *controller.*', size: 56, height: 0.96)),
            Rv(d: 2, child: lead('Air traffic control on your phone and in your browser. Real airports, three seats, and your own voice on the radio. Everything around you, the other controllers, the crews, the weather, is run by the game.', top: 22)),
            Rv(d: 3, child: ctas([if (host.onPlay != null) Btn('Play now', onTap: host.onPlay), if (host.onLearn != null) Btn('Learn in ten minutes', onTap: host.onLearn, ghost: true)])),
            const SizedBox(height: 36),
            const SizedBox(
              height: 330,
              child: Stack(clipBehavior: Clip.none, children: [
                Positioned(left: 0, right: 0, top: 0, child: Rv(d: 2, child: BrowserShot('assets/story/desk-play.webp'))),
                Positioned(right: 4, top: 70, child: Rv(d: 4, child: PhoneShot('assets/story/app-play.webp', tilt: 5, width: 128))),
              ]),
            ),
          ]),
        ),
        Badges(items: const [
          (Color(0xFFF5933F), -6, 'real airports', Count(6)),
          (Color(0xFFF2D16B), 4, 'seats: ground, tower, approach', Count(3)),
          (Color(0xFF9BE3A6), -3, 'liveries in the fleet', Count(1245)),
          (Color(0xFF8FB8FF), 6, 'GPUs needed to play', Count(0)),
          (Color(0xFFE6B3FF), -5, 'MIT licence, open source', Text('Open')),
        ]),
        const Section(
          eyebrow: '01 · One call',
          title: 'Say it. *It flies.*',
          lead: 'Air traffic control is a spoken job, and games usually turn it into menus. Here you say the clearance out loud. A small model for each step that listens or decides; a model only ever writes one typed line, like UAL214 C 5000. The rest is rules, the game engine and a safety gate.',
          children: [Chain(steps: kCall)],
        ),
        Padding(padding: const EdgeInsets.symmetric(horizontal: 20), child: ctas([Btn('How the models were trained →', onTap: () => host.open(context, StoryPage.models), ghost: true)], top: 4)),
        const Marquee(words: ['Cleared to land', 'Push and start approved', 'Hold short of runway two eight left', 'Climb and maintain five thousand', 'Contact departure', 'Line up and wait', 'Turn left heading two seven zero', 'Taxi via alpha, bravo']),
        Section(
          eyebrow: '02 · What runs itself',
          title: 'One player. *A whole airport* around them.',
          lead: 'You work one seat. The game plays everyone else, and plays them like people.',
          children: [for (var i = 0; i < _auto.length; i++) Rv(d: i % 3, child: StoryCard(k: _auto[i].$1, title: _auto[i].$2, text: _auto[i].$3, tag: _auto[i].$4))],
        ),
        Section(
          eyebrow: '03 · Three seats',
          title: 'Ground, tower, *approach.*',
          lead: 'Take one, or switch between them in a shift. Every seat is the same airport, the same traffic, seen from a different job.',
          rule: true,
          children: [
            const Facts(items: [
              ('Ground.', 'Pushbacks and taxi routes, gate to runway and back, on a 3D airport built from real data.'),
              ('Tower.', 'Runways: land them, launch them, keep the spacing between a super and the jet behind it.'),
              ('Approach.', 'Vector and sequence the arrivals onto final on a live radar, or send them to hold.'),
            ]),
            if (host.onLearn != null) ctas([Btn('Learn in ten minutes', onTap: host.onLearn)], top: 6),
            Padding(padding: const EdgeInsets.only(top: 26), child: Rv(child: ClipRRect(borderRadius: BorderRadius.circular(14), child: Image.asset('assets/story/0780.webp', fit: BoxFit.cover)))),
          ],
        ),
        Section(
          eyebrow: '04 · On your phone',
          title: 'The whole game, *in your pocket.*',
          lead: 'You are holding it: one Flutter app for iPhone and Android, upright, with the 3D map. The same game core as the website runs inside it, the airports and aircraft are packed in, and your voice is recognised on the phone itself.',
          rule: true,
          children: [
            const SizedBox(height: 26),
            SizedBox(
              height: 420,
              child: ListView(scrollDirection: Axis.horizontal, clipBehavior: Clip.none, children: const [
                _Shot('Open', 'assets/story/app-home.webp', 'Take the frequency', 'It opens on the live radar at SFO.'),
                _Shot('Play', 'assets/story/app-play.webp', 'Work the traffic', 'Flight cards below, hold to talk.'),
                _Shot('Talk', 'assets/story/app-voice.webp', 'Your voice stays on the phone', 'The speech model downloads once.'),
              ]),
            ),
            const Metrics(items: [
              (Text('iPhone + Android'), 'one app from one codebase, built with Flutter for both'),
              (Text('On device'), 'speech recognition runs on the phone; your voice never leaves it'),
              (Count(136, suf: ' MB'), 'the speech model, downloaded once and checked file by file'),
              (Text('One core'), 'the same game logic as the website, running in QuickJS inside the app'),
            ]),
            Padding(
              padding: const EdgeInsets.only(top: 18),
              child: Rv(
                child: Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(color: SC.card, borderRadius: BorderRadius.circular(18), border: Border.all(color: SC.line)),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    headline('Not in a store. *Share it yourself.*', size: 26),
                    lead('OpenATC is free and open source, so the app is not sold through a store. A friend on Android downloads OpenATC-android.apk from the newest GitHub release and opens it; on an iPhone it is built from the source with Xcode.', top: 10),
                    ctas([
                      Btn('Releases on GitHub ↗', onTap: () => openLink(context, '$kRepo/releases/latest')),
                      Btn('The app’s source ↗', onTap: () => openLink(context, '$kRepo/tree/main/mobile'), ghost: true),
                    ], top: 16),
                  ]),
                ),
              ),
            ),
          ],
        ),
        EdgeSection(short: true, onMore: () => host.open(context, StoryPage.models)),
        const Section(
          eyebrow: '05 · What it runs on',
          title: 'Everything, *kept open.*',
          lead: 'The whole project is open source under the MIT licence: the game, the models and how they were trained, the phone app and the tests.',
          rule: true,
          children: [StackPanels(groups: _stack)],
        ),
        const Section(
          eyebrow: '06 · How it is tested',
          title: 'Ten shifts in *forty seconds.*',
          lead: 'Every change to traffic, taxi, runways or the AI controllers runs through a wire simulator: ten full 40-minute sessions of the real game logic at once, nothing drawn. A gate lab drives every stand at every airport, and Playwright plays the game end to end.',
          rule: true,
          children: [
            Metrics(cols: 3, items: [
              (Count(10), 'full sessions per check'),
              (Count(40, pre: '~', suf: ' s'), 'for all ten'),
              (Count(6), 'airports, every stand driven'),
            ]),
          ],
        ),
        closer('Take the *first shift.*', [
          if (host.onPlay != null) Btn('Play now', onTap: host.onPlay),
          Btn('Source on GitHub ↗', onTap: () => openLink(context, kRepo), ghost: true),
        ]),
      ]);
}

class _E extends StatelessWidget {
  const _E(this.t);
  final String t;
  @override
  Widget build(BuildContext context) => eyebrow(t);
}

class _Shot extends StatelessWidget {
  const _Shot(this.pill, this.asset, this.title, this.text);
  final String pill, asset, title, text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(right: 18),
        child: SizedBox(
          width: 150,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(borderRadius: BorderRadius.circular(999), border: Border.all(color: const Color(0x59F5933F))),
              child: Text(pill, style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 11, color: SC.o)),
            ),
            const SizedBox(height: 12),
            PhoneShot(asset, width: 128),
            const SizedBox(height: 12),
            Text(title, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13.5, fontWeight: FontWeight.w700, color: SC.ink)),
            Text(text, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, height: 1.4, color: SC.muted)),
          ]),
        ),
      );
}
