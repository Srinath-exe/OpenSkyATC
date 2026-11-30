// "The models" (the web's /models, src/game/Story/ModelsPage.tsx): every model that hears, reads, checks or speaks in
// OpenATC, measured on real air traffic control radio and set against well-known models. The numbers are the site's
// (public/reports/models-round6.html, speech round 3 and command round 6).

import 'package:flutter/material.dart';

import '../ui/about_screen.dart' show openLink, kSite;
import '../ui/theme.dart';
import 'edge.dart';
import 'game_story.dart' show kCall;
import 'kit.dart';

const _hf = 'https://huggingface.co/srinath-exe';
const _real = 211;

const _models = [
  ('01 · Hearing it', 'ATC-ASR', '110M weights · 131 MB · server CPU, browser and phone', 'Speech to text, built for the radio. NVIDIA Parakeet TDT 110M, fine-tuned on 190 hours of air traffic control speech: real controllers from three public corpora, and tens of thousands of synthetic calls in many voices and accents, through VHF static, dropouts and calls stepped on by another station.', (3.2, 1, '', '%'), 'words wrong on 211 real controller transmissions it never trained on', [('0.6%', 'words wrong on a real player’s voice'), ('150 ms', 'to hear a five-second call on a CPU')]),
  ('02 · Reading it', 'System One', '2M weights · 2 MB · on the phone, 0.1–0.2 s', 'Text to command. A small transformer trained from scratch, with its own 1,349-piece vocabulary where every ATC word is a single piece. It only runs when the rules cannot read the sentence, and it only ever writes one line.', (163.0, 0, '', '/211'), 'real controller calls turned into the right command; none sent wrong', [('96/156', 'hard ground and tower calls: long taxi routes, crossings, intersections'), ('51/60', 'right on an independent exam in everyday wording')]),
  ('03 · Checking it', 'Safety gate', 'one small verifier per command model · < 1 ms', 'Decides what happens to each command: send it, ask the controller to confirm, or have the pilot say “say again”. A wrong command sent costs more than a question.', (1.1, 1, '', '%'), 'wrong commands sent, down from 15.8% on confidence alone', [('0 of 211', 'real controller calls sent wrong'), ('108/115', 'things that were not commands, held back')]),
  ('04 · Answering it', 'Pilot voice', 'Paradee 8M in the browser · the phone’s own voice here', 'The pilot reads the clearance back, asks when it is unclear, and questions a taxi route that does not work. The voice is third party; the aviation pronunciations are ours.', (6.0, 0, '', '×'), 'faster than real time inside a browser tab', [('0.06%', 'word error read back on 240 lingo-heavy lines'), ('ATC lexicon', 'so “niner”, “FL240” and “28L” come out right')]),
];

const _tried = [
  ('A 0.8B model fine-tuned as the command model', '100 / 100', '400× larger; needs a GPU or a cloud server'),
  ('LFM2.5 230M fine-tuned', '97 / 93', 'the same: a cloud path'),
  ('vLLM serving test', '363 requests/s at 64 users', 'proved the cloud path scales; not needed'),
  ('Practice against the game (GRPO)', 'wrong-aircraft errors 74 → 44', 'superseded by free-wording training'),
  ('Masked diffusion language model', '+4 to +7 points on span repair', 'a research piece'),
  ('Moonshine fine-tuned for the browser', '0.3% synthetic, 27.7% on a real voice', 'did not transfer to real speech'),
  ('Large Parakeet 0.6B, two rounds', '1.7% words wrong', 'the 110M beat it'),
  ('Command model at 2M / 11M / 26M', 'within 2 points of each other', 'better data moved accuracy 37 points; size did not'),
];

class ModelsStoryScreen extends StatelessWidget {
  const ModelsStoryScreen({super.key, required this.host});
  final StoryHost host;

  @override
  Widget build(BuildContext context) {
    final h = MediaQuery.sizeOf(context).height;
    return StoryScaffold(page: StoryPage.models, host: host, children: [
      // the hero over a still of the landing film
      SizedBox(
        height: h * 0.78,
        child: Stack(fit: StackFit.expand, children: [
          Image.asset('assets/story/land.jpg', fit: BoxFit.cover),
          const DecoratedBox(decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: [Color(0x330B0B0D), Color(0x990B0B0D), SC.bg], stops: [0, 0.55, 1]))),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 26),
            child: Column(mainAxisAlignment: MainAxisAlignment.end, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Rv(child: eyebrow('The models')),
              Rv(d: 1, child: headline('It hears *real* air traffic control.', size: 50, height: 0.96)),
              Rv(d: 2, child: lead('Not just a game’s own phrasing. Small models trained for this one job understand real controllers on real radio: accents, static, clipped words, the lot. They run on a CPU, in a browser tab and on this phone. No large language model. No GPU to play.', top: 20)),
              Rv(d: 3, child: ctas([if (host.onPlay != null) Btn('Talk to the planes', onTap: host.onPlay)])),
            ]),
          ),
        ]),
      ),
      const Padding(
        padding: EdgeInsets.symmetric(horizontal: 20),
        child: Metrics(top: 10, items: [
          (Count(3.2, dec: 1, suf: '%'), 'words wrong on real controllers’ radio, against 18% for Whisper large-v3-turbo'),
          (Count(0), 'wrong commands sent on 211 real transmissions, straight from the audio'),
          (Count(2, suf: ' MB'), 'the command model: small enough to run in a tenth of a second'),
          (Count(190, suf: ' h'), 'of air traffic speech behind the speech model'),
        ]),
      ),
      const EdgeSection(),
      const Section(
        eyebrow: 'The chain',
        title: 'A model only ever *writes one line.*',
        lead: 'Microphone, speech to text, clean-up rules, the game’s command parser, and only if the rules fail, the command model. Then the safety gate, the engine, a readback from fixed phrasing, and the pilot’s voice. The model never touches the game’s state.',
        rule: true,
        children: [Chain(steps: kCall)],
      ),
      Section(
        eyebrow: 'Head to head',
        title: 'Up against *the big names.*',
        lead: 'The same $_real recordings for every model: real controllers from the ATCO2, UWB-ATCC and ATCOSIM corpora (Czech, Swiss and European radio, held out from all training). Whisper gets the callsigns on frequency in its prompt, the same help ours gets.',
        rule: true,
        children: [
          _vs('Words wrong on real ATC radio', 'Lower is better.', const [
            ('Whisper base.en', 'OpenAI · 74M', 30.5, '30.5%', false),
            ('Whisper small.en', 'OpenAI · 244M', 17.5, '17.5%', false),
            ('Whisper large-v3-turbo', 'OpenAI · 809M', 17.7, '17.7%', false),
            ('ATC-ASR, last round', 'ours · 110M', 4.0, '4.0%', false),
            ('ATC-ASR', 'ours · 110M', 3.2, '3.2%', true),
          ]),
          _vs('Real calls turned into the right command, from the audio', 'Higher is better. Same game, same rules and command model; only the ears change.', const [
            ('Whisper base.en', 'OpenAI · 74M · 2 sent wrong', 73, '73/211', false),
            ('Whisper small.en', 'OpenAI · 244M · 3 sent wrong', 110, '110/211', false),
            ('Whisper large-v3-turbo', 'OpenAI · 809M · 1 sent wrong', 117, '117/211', false),
            ('ATC-ASR', 'ours · 110M · none sent wrong', 154, '154/211', true),
          ], max: _real.toDouble()),
          _vs('What training on ATC speech does', 'The same 110M network, as NVIDIA released it and after our training, on each corpus’s own test set. Words wrong, lower is better.', const [
            ('Stock, UWB-ATCC', 'Czech approach and tower', 79.8, '79.8%', false), ('Ours, UWB-ATCC', '', 17.8, '17.8%', true),
            ('Stock, ATCO2', 'many airports, noisy', 60.8, '60.8%', false), ('Ours, ATCO2', '', 23.4, '23.4%', true),
            ('Stock, ATCOSIM', 'European controllers', 39.7, '39.7%', false), ('Ours, ATCOSIM', '', 2.3, '2.3%', true),
          ]),
        ],
      ),
      for (final m in _models)
        Section(
          eyebrow: m.$1,
          title: '${m.$2}*.*',
          rule: true,
          children: [
            Rv(child: lead(m.$4, top: 20)),
            Rv(d: 1, child: Padding(padding: const EdgeInsets.only(top: 18), child: eyebrow(m.$3, color: SC.faint))),
            Metrics(top: 10, items: [
              (Count(m.$5.$1, dec: m.$5.$2, suf: m.$5.$4, style: const TextStyle(color: SC.o)), m.$6),
              for (final (b, l) in m.$7) (Text(b, style: const TextStyle(fontSize: 28)), l),
            ]),
          ],
        ),
      const Section(
        eyebrow: 'Real radio',
        title: 'Built from what controllers *actually say.*',
        lead: 'Real controllers wrap every instruction in the rest of radio life: a greeting, the unit naming itself, the wind, a “roger” first, a rate of descent tacked on, flight levels said in hundreds, airlines the game has never flown. We measured that on public recordings and taught the rules and the command model all of it.',
        rule: true,
        children: [
          Rv(child: Say(parts: 'lufthansa four three nine three, *good afternoon*, descend flight level two eight zero, *your rate of descent not above one eight zero zero feet*', note: '→ DLH4393 descend FL280. The greeting and the rate are radio life, not a second command.')),
          _BeforeAfter(from: 105, to: 163, text: 'of 211 real controller calls understood, before and after. Wrong sends stayed at zero.'),
          _BeforeAfter(from: 86, to: 96, text: 'of 156 hard ground and tower calls: routes, crossings, intersection departures.'),
        ],
      ),
      const Section(
        eyebrow: 'Hard ground work',
        title: 'The taxi call *nobody wants to read back.*',
        lead: 'Long routes said in one breath, two runways crossed, an intersection departure, a land-and-hold-short, a give-way to traffic crossing ahead. Each is its own exam at the game’s six airports, with their real runways and taxiways.',
        rule: true,
        children: [
          Rv(child: Say(parts: 'all nippon two eight five, taxi runway zero five via *echo three, kilo one, charlie three, hotel three, tango three*, *cross* zero four', note: '→ five taxiways in order and one runway crossing, kept as one clearance.')),
          Rv(d: 1, child: Say(parts: 'speedbird two one, runway two eight left *at mike one*, line up and wait', note: '→ an intersection departure: the aircraft lines up from M1, not the full length.')),
        ],
      ),
      const Section(
        eyebrow: 'Pilots talk back',
        title: 'When it is not clear, *they ask.*',
        lead: 'A real pilot does not fly a clearance they did not catch. Neither do these. When the models are unsure, the pilot asks on the radio instead of the screen showing an error, and a crew new to the airport asks which way to go.',
        rule: true,
        children: [
          SizedBox(height: 18),
          Rv(child: _Msg(me: true, who: 'You', text: 'speedbird two three, descend … five thousand')),
          Rv(d: 1, child: _Msg(me: false, who: 'Speedbird 23', text: 'Confirm descend and maintain five thousand, Speedbird two three?')),
          Rv(d: 2, child: _Msg(me: true, who: 'You', text: 'Affirm')),
          Rv(d: 3, child: _Msg(me: true, who: 'You', text: 'united four five six, taxi to runway two eight right')),
          Rv(d: 4, child: _Msg(me: false, who: 'United 456', text: 'Do we go via lima or bravo?')),
        ],
      ),
      Section(
        eyebrow: 'Training the ears',
        title: 'Trained on *bad radio*, on purpose.',
        lead: 'Every training call was heard two different ways: as spoken, through the game’s radio, a laptop microphone, a phone line, and the new harsh ones. Sixteen thousand new calls were spoken for this round in many voices, a third of them fast and a third with Spanish, French, Hindi, Italian or Portuguese accents.',
        rule: true,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 22),
            child: Rv(
              child: Wrap(spacing: 8, runSpacing: 8, children: [
                for (final (b, t) in const [('VHF', 'heavy static with carrier dropouts'), ('stepped on', 'a second station keying up underneath'), ('clipped', 'an overdriven microphone'), ('radio', '300–3,400 Hz, squelch'), ('laptop', 'fan noise and room echo'), ('phone', '8 kHz telephone band'), ('fast', 'up to 1.4× speed')])
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(color: SC.card, borderRadius: BorderRadius.circular(12), border: Border.all(color: SC.line)),
                    child: Text.rich(TextSpan(children: [TextSpan(text: '$b  ', style: const TextStyle(fontFamily: AtcFonts.mono, color: SC.o)), TextSpan(text: t)]), style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 12.5, color: SC.muted)),
                  ),
              ]),
            ),
          ),
          const Rv(child: StoryCard(k: 'DATA', title: '', big: Count(190, suf: ' hours', style: _cardBig), text: 'Of ATC speech: real controllers from public corpora plus synthetic calls built from real-world phrasing and the game’s hard ground work.')),
          const Rv(d: 1, child: StoryCard(k: 'COMMAND DATA', title: '', big: Count(205000, suf: ' situations', style: _cardBig), text: 'Simulated from the game across 11 airports, rendered into the many ways people actually say a clearance.')),
          const Rv(d: 2, child: StoryCard(k: 'VOCABULARY', title: '', big: Count(1349, suf: ' pieces', style: _cardBig), text: 'A tokenizer built for the job: every ATC word is a single piece, so a 2M model has room to think.')),
          const Rv(child: StoryCard(k: 'SPEED', title: '4.5× and 7×', text: 'Faster answers from a key-value cache written by hand, and from reusing the prompt between calls.')),
          const Rv(d: 1, child: StoryCard(k: 'SIZE SWEEP', title: '2M · 11M · 26M', text: 'Within 2 points of each other. Better data moved accuracy 37 points; size did not.')),
          const Rv(d: 2, child: StoryCard(k: 'HOTWORDS', title: '+15.5 points', text: 'Biasing speech recognition toward the callsigns on frequency, with the same model.')),
        ],
      ),
      Section(
        eyebrow: 'Tried, not shipped',
        title: 'What we ran *and left out.*',
        lead: 'Some of these scored higher. They needed a GPU or a cloud server to play, and the point was a game that runs on what you already have.',
        rule: true,
        children: [
          const SizedBox(height: 20),
          for (var i = 0; i < _tried.length; i++)
            Rv(
              d: i % 3,
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 14),
                decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: SC.line))),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_tried[i].$1, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 14.5, fontWeight: FontWeight.w700, color: SC.ink)),
                  const SizedBox(height: 4),
                  Text(_tried[i].$2, style: const TextStyle(fontFamily: AtcFonts.mono, fontSize: 12.5, color: SC.o)),
                  const SizedBox(height: 2),
                  Text(_tried[i].$3, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, color: SC.muted)),
                ]),
              ),
            ),
        ],
      ),
      const Section(
        eyebrow: 'Not right yet',
        title: 'What is *still hard.*',
        rule: true,
        children: [
          Facts(items: [
            ('Noisy real radio', 'is still the hardest: about one word in five is wrong on the noisiest public recordings. The command chain asks rather than guesses, so those become a “say again”, not a wrong command.'),
            ('Licences.', 'The speech model was fine-tuned partly on datasets with non-commercial licences: fine for a free game; a commercial release would retrain on synthetic audio only.'),
            ('More real voices.', 'Players can give their radio calls to train the next speech model, opt-in only and deleted after training (Settings › Voice).'),
          ]),
        ],
      ),
      closer('Hear it *for yourself.*', [
        if (host.onPlay != null) Btn('Play and talk', onTap: host.onPlay),
        Btn('Weights on Hugging Face ↗', onTap: () => openLink(context, _hf), ghost: true),
        Btn('The full report ↗', onTap: () => openLink(context, '$kSite/reports/models-round6.html'), ghost: true),
      ]),
    ]);
  }

  Widget _vs(String title, String note, List<(String, String, double, String, bool)> rows, {double? max}) => Padding(
        padding: const EdgeInsets.only(top: 30),
        child: Rv(
          child: Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(color: SC.card, borderRadius: BorderRadius.circular(18), border: Border.all(color: SC.line)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: const TextStyle(fontFamily: SC.serif, fontSize: 22, height: 1.15, color: SC.ink)),
              const SizedBox(height: 6),
              Text(note, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 13, height: 1.45, color: SC.muted)),
              const SizedBox(height: 16),
              Bars(rows: rows, max: max),
            ]),
          ),
        ),
      );
}

const _cardBig = TextStyle(fontFamily: SC.serif, fontSize: 28, fontWeight: FontWeight.w500, height: 1.1, color: SC.ink);

class _BeforeAfter extends StatelessWidget {
  const _BeforeAfter({required this.from, required this.to, required this.text});
  final int from, to;
  final String text;
  @override
  Widget build(BuildContext context) => Rv(
        child: Padding(
          padding: const EdgeInsets.only(top: 26),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
              Text('$from', style: const TextStyle(fontFamily: SC.serif, fontSize: 40, color: SC.faint, decoration: TextDecoration.lineThrough, decorationColor: SC.faint)),
              const Padding(padding: EdgeInsets.symmetric(horizontal: 12), child: Text('→', style: TextStyle(fontSize: 26, color: SC.muted))),
              Count(to.toDouble(), style: const TextStyle(fontFamily: SC.serif, fontSize: 64, height: 1, color: SC.o)),
            ]),
            const SizedBox(height: 6),
            Text(text, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 14, height: 1.45, color: SC.muted)),
          ]),
        ),
      );
}

class _Msg extends StatelessWidget {
  const _Msg({required this.me, required this.who, required this.text});
  final bool me;
  final String who, text;
  @override
  Widget build(BuildContext context) => Align(
        alignment: me ? Alignment.centerRight : Alignment.centerLeft,
        child: Container(
          constraints: const BoxConstraints(maxWidth: 290),
          margin: const EdgeInsets.only(bottom: 10),
          padding: const EdgeInsets.fromLTRB(14, 10, 14, 12),
          decoration: BoxDecoration(
            color: me ? const Color(0x24F5933F) : SC.card,
            borderRadius: BorderRadius.only(topLeft: const Radius.circular(16), topRight: const Radius.circular(16), bottomLeft: Radius.circular(me ? 16 : 4), bottomRight: Radius.circular(me ? 4 : 16)),
            border: Border.all(color: me ? const Color(0x4DF5933F) : SC.line),
          ),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(who.toUpperCase(), style: TextStyle(fontFamily: AtcFonts.mono, fontSize: 10.5, letterSpacing: 1, color: me ? SC.o : SC.faint)),
            const SizedBox(height: 4),
            Text(text, style: const TextStyle(fontFamily: AtcFonts.sans, fontSize: 14.5, height: 1.4, color: SC.ink)),
          ]),
        ),
      );
}
