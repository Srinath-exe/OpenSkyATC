<a href="https://openatc.aeon-labs.site">
<picture>
  <source media="(max-width: 600px)" srcset=".github/readme/openatc-phone.webp">
  <img src=".github/readme/openatc.webp" width="100%" alt="OpenATC: the game's night film of a landing, taxi, pushback and take-off at San Francisco, with the spoken calls typed over it.">
</picture>
</a>

<p align="center">
  <a href="https://openatc.aeon-labs.site"><img src=".github/readme/pill-play.webp" height="42" alt="Play it live"></a>&nbsp;
  <a href="https://openatc.aeon-labs.site/learn"><img src=".github/readme/pill-learn.webp" height="42" alt="Learn the ropes"></a>&nbsp;
  <a href="https://huggingface.co/collections/srinath-exe/openatc-6b0d346a6e949baf7f3c70ee"><img src=".github/readme/pill-models.webp" height="42" alt="Get the models"></a>
</p>

<p align="center">
  <a href="https://huggingface.co/spaces/srinath-exe/openatc"><b>Try the voice chain in your browser</b></a> ·
  <a href="https://github.com/Srinath-exe/OpenSkyATC/releases/latest"><b>Android app (APK)</b></a> ·
  <a href="https://srinath.aeon-labs.site">Portfolio</a> ·
  <a href="https://huggingface.co/srinath-exe">Hugging Face</a> ·
  <a href="https://x.com/srinath_exe">X</a> ·
  <a href="https://www.linkedin.com/in/srinath-exe">LinkedIn</a> ·
  <a href="mailto:1406srinath@gmail.com">Email</a>
</p>

<p align="center"><b>6</b> real airports &nbsp;·&nbsp; <b>3</b> seats &nbsp;·&nbsp; <b>1,245</b> liveries &nbsp;·&nbsp; <b>146 MB</b> of AI, all of it on your device &nbsp;·&nbsp; <b>0</b> GPUs</p>

You are the ground, tower or approach controller at San Francisco, New York JFK, Paris, Dubai, Singapore or Tokyo. Key the mic and talk the way a real controller does; the pilots read it back, ask when they did not catch it, and fly what you said. Everything that listens, understands or speaks runs on small models, in the browser tab or in the phone app. **No large language model and no GPU, anywhere.**

> OpenATC was called SkyControl until recently, so some internal names still carry the old one. The models are in the [OpenATC collection](https://huggingface.co/collections/srinath-exe/openatc-6b0d346a6e949baf7f3c70ee) on Hugging Face.

## The game

<picture>
  <source media="(max-width: 600px)" srcset=".github/readme/screens-phone.webp">
  <img src=".github/readme/screens.webp" width="100%" alt="OpenATC in a browser: San Francisco in 3D with the flight board. Beside it the Android app: choosing an airport, an ANA 737 being pushed back at Singapore, and Changi from above.">
</picture>

You work one seat; the game plays everyone else, and plays them like people.

- **The other seats are covered.** An AI controller sequences arrivals with wake spacing, releases departures and hands frequencies over.
- **Pilots who think.** Each crew remembers what it was told, questions instructions that conflict, and offers its own taxi route when yours is too tight for the aircraft.
- **Holding, flown properly.** Direct, teardrop and parallel entries, the wind flown out, stacks 1,000 ft apart with an expect-further-clearance time.
- **A radio that feels alive.** Calls stepped on, similar callsigns, ride reports, a storm deviation, the odd mayday.
- **Mistakes that explain themselves.** A wrong clearance names the exact part and how to fix it.

## Six airports

<picture>
  <source media="(max-width: 600px)" srcset=".github/readme/airports-phone.webp">
  <img src=".github/readme/airports.webp" width="100%" alt="The six airports drawn from their taxiway networks: San Francisco, New York JFK, Paris Charles de Gaulle, Dubai, Singapore Changi and Tokyo Haneda.">
</picture>

Built from OpenStreetMap: every runway, taxiway, stand and hold-short line, 2,346 stands in all. Taxi routes are found on the real network with turns the aircraft can make, and a gate lab drives every pushback and taxi route at each airport before it ships.

## How it works

<picture>
  <source media="(max-width: 600px)" srcset=".github/readme/pipeline-phone.webp">
  <img src=".github/readme/pipeline.webp" width="100%" alt="You say: Alaska 331, let's get you up to seven thousand. ATC-ASR hears it in 161 ms. System One writes ASA331 Altitude 7000 in 119 ms. The safety gate is 99.6% sure and sends it. The pilot answers: climb seven thousand, Alaska 331.">
</picture>

Rules read standard phraseology first. The command model, System One, steps in only when they can't. It writes a typed command line such as `UAL214 C 5000`, which the game's own parser checks, and it can only choose aircraft that are on frequency. It never touches game state. The safety gate then sends the command, asks you to confirm, or has the pilot say "say again".

<details>
<summary>The same thing as a diagram, with the files</summary>

```
mic ─▶ speech to text ─▶ clean-up rules ─▶ command parser ─┬─▶ safety gate ─▶ send / ask to confirm / "say again"
       ATC-ASR 110M      asr-repair.ts     commands.ts     └─ if the rules fail: System One (2M)
                                                                                        │
pilot readback ◀── pilot voice (Paradee 8M) ◀── phraseology.ts ◀── game engine
```

</details>

## Measured on real radio

<picture>
  <source media="(max-width: 600px)" srcset=".github/readme/bench-phone.webp">
  <img src=".github/readme/bench.webp" width="100%" alt="Words wrong on 211 real controller transmissions: ATC-ASR 110M 3.2%, its last round 4.0%, Whisper small.en 17.5%, Whisper large-v3-turbo 17.7%, Whisper base.en 30.5%. Right command from the audio, out of 211: ATC-ASR 154, Whisper large-v3-turbo 117, small.en 110, base.en 73. No wrong command sent on the 211 real calls. 1.1% wrong commands sent after the safety gate, down from 15.8% on confidence alone.">
</picture>

<sub>The same 211 recordings for every model: real controllers from the ATCO2, UWB-ATCC and ATCOSIM corpora, held out from all training. Whisper gets the callsigns on frequency in its prompt, the same help ours gets. The command chart runs the whole chain from the audio: clean-up, rules, System One and the safety gate. Full numbers: <a href="https://openatc.aeon-labs.site/models">openatc.aeon-labs.site/models</a>.</sub>

## On your device

<picture>
  <source media="(max-width: 600px)" srcset=".github/readme/edge-phone.webp">
  <img src=".github/readme/edge.webp" width="100%" alt="No cloud, no GPU: the AI runs on your phone. ATC-ASR 136 MB, about 450 MB of memory, 0.15 s. System One 2.1 MB, about 15 MB, 58 ms. Safety gate 0.1 MB, under 1 ms. Paradee 8M 8.2 MB, about 90 MB, 6 times real time. All four use about 556 MB, 9% of a 6 GB phone.">
</picture>

| model | job | runs | size | speed |
|---|---|---|---|---|
| [**ATC-ASR**](https://huggingface.co/srinath-exe/openatc-asr-110m) | your voice to text, fine-tuned from NVIDIA Parakeet on 190 hours of air-traffic speech | phone and browser (a CPU server until it has downloaded) | 110M weights, 136 MB | 0.15 s for a five-second call |
| [**System One**](https://huggingface.co/srinath-exe/openatc-command-2m) | what you said to a command, trained from scratch | phone and browser | 2M weights, 2 MB | 58 ms median |
| **Safety gate** | send, ask to confirm, or "say again" | phone and browser | 0.07 MB | under 1 ms |
| **Paradee 8M** (third party) | the pilots' voices, through a radio filter | browser (the phone's own voice in the app) | 8.2 MB | 6× real time |

System One learned from 205,000 situations the game generated itself, across 11 airports, with a 1,349-piece tokenizer where every air-traffic word is one piece. 2M, 11M and 26M versions came within 2 points of each other: better data moved accuracy 37 points, size did not. The training code and write-ups are in [`ml/`](ml/).

## Run it

```bash
npm install
npm run dev               # http://localhost:3000
npm run typecheck
bash scripts/test-sim.sh tests/commands tests/engine tests/systems tests/tutor   # headless tests (node:test)
npm run test:e2e          # Playwright
```

Typing commands always works. Voice input needs the speech server in `src/app/api/voice/stt/`, which loads ATC-ASR from `~/.cache/openatc-stt/` (set `OPENATC_STT_PARAKEET_DIR`). Without it the game uses the browser's own speech recognition.

This repository is a snapshot from 30 November 2026, the same code as the live game that day.

## Android app

The whole game, held upright: the same engine as the website runs inside it (QuickJS), the six airports and every aircraft are packed in, and speech is recognised on the phone. Download `OpenATC-android.apk` from the [newest release](https://github.com/Srinath-exe/OpenSkyATC/releases/latest) and allow your phone to install it (Android 7 or newer, 64-bit). It is not in an app store. To build it yourself see [`mobile/`](mobile/); you need your own Mapbox token. There is no iPhone build: it needs a Mac and Apple's signing, and is untested.

## Where things are

| path | what |
|---|---|
| [`src/lib/sim/`](src/lib/sim/) | the game engine: aircraft, commands, phraseology, the pilot brain |
| [`src/lib/voice/`](src/lib/voice/) | the voice chain: recogniser, clean-up rules, command model client, safety gate |
| [`src/components/atc/WorldMap/`](src/components/atc/WorldMap/) | the 3D airport (three.js), sky and weather; world data baked by `scripts/bake_world.py` |
| [`src/game/`](src/game/) | the game UI: flight board and cards, settings, the tutorial, the story pages |
| [`src/app/`](src/app/) | pages: landing `/`, set-up `/start`, game `/play`, tutorial `/learn`, settings |
| [`ml/`](ml/) | everything trained: data generators, tokenizer, command model, safety gate, speech and voice benchmarks |
| [`mobile/`](mobile/) | the Flutter app: the same game engine, native in portrait, on-device speech, the story screens |
| [`tests/`](tests/) | engine, commands, systems and tutorial (headless), and Playwright end-to-end |

## Licence

Code: MIT. The command model is Apache-2.0, the speech model CC BY-NC-SA 4.0 (non-commercial, from its training data), the aircraft models GNU GPL v2. Media and data have their own terms: see [NOTICE.md](NOTICE.md).

Built by [Srinath H](https://srinath.aeon-labs.site). The other one: [Stratify MCP](https://github.com/Srinath-exe/stratify-mcp).
