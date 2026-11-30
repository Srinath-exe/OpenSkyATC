'use client'
/* /game: what OpenATC is, what it runs by itself, how one spoken call travels, the phone app, and everything it is built with. */
import * as React from 'react'
import Link from 'next/link'
import { SiteFooter } from '@/app/_lib/SiteFooter'
import { EdgeSection } from './Edge'
import { Badge, Browser, Chain, Count, Device, Rv, Section, Stack, StoryNav, StoryPage, st as s } from './Story'

const RELEASES_URL = 'https://github.com/Srinath-exe/OpenSkyATC/releases/latest'
const REPO_URL = 'https://github.com/Srinath-exe/OpenSkyATC'
const APP_SRC_URL = `${REPO_URL}/tree/main/mobile`

export const CALL = [
  { k: 'You speak', t: 'Hold push to talk and say the clearance the way a controller would.', m: 'mic · 16 kHz' },
  { k: 'Hearing it', t: 'Speech to text, fine-tuned on air traffic speech.', m: 'ATC-ASR · 110M' },
  { k: 'Reading it', t: 'Rules first; a 2M model only when the rules cannot.', m: 'System One · 2M' },
  { k: 'Checking it', t: 'Send it, ask you to confirm, or "say again".', m: 'safety gate · <1 ms' },
  { k: 'Flying it', t: 'The game engine turns one typed command into flight.', m: 'engine' },
  { k: 'Answering', t: 'The pilot reads it back in a synthetic voice.', m: 'Paradee · 8M' },
]

const AUTO = [
  ['01', 'The other seats are covered', 'Work ground and an AI controller runs tower and approach around you: arrivals sequenced with wake spacing, departures released, frequencies handed over.', 'auto mode'],
  ['02', 'Pilots who think', 'Each crew remembers what it was told, questions instructions that conflict, and speaks up when a taxi route is too tight for the aircraft, offering the one it planned.', 'pilot brain · taxi talk-back'],
  ['03', 'Holding, flown properly', 'Direct, teardrop and parallel entries from the heading at the fix, the wind flown out, stacks 1,000 ft apart with an expect-further-clearance time.', 'holds'],
  ['04', 'A radio that feels alive', 'Calls stepped on, similar callsigns, ride reports, a storm deviation, the odd mayday, and voices that tighten under stress.', 'crew life'],
  ['05', 'Mistakes that explain themselves', 'When a clearance is wrong the game names the exact part and how to fix it, instead of a code.', 'explain'],
  ['06', 'Every stand checked', 'A gate lab drives every pushback and taxi route at each airport, so no aircraft gets a route it cannot fly.', 'gate lab'],
] as const

const STACK = [
  { title: 'The game', tint: '#f5933f', items: [['TypeScript', 'typescript'], ['Next.js', 'nextdotjs'], ['React', 'react'], ['three.js', 'threedotjs', '3D aircraft, sky, weather'], ['Mapbox GL', 'mapbox', 'the world map'], ['WebAssembly', 'webassembly', 'pilot voice in the tab']] as [string, string?, string?][] },
  { title: 'The models', tint: '#8fb8ff', items: [['PyTorch', 'pytorch'], ['Hugging Face TRL / PEFT', 'huggingface'], ['ONNX Runtime', 'onnx', 'in the browser'], ['sherpa-onnx', 'onnx', 'on the phone'], ['vLLM', undefined, 'serving tests'], ['Python', 'python'], ['NumPy', 'numpy']] as [string, string?, string?][] },
  { title: 'The phone', tint: '#9be3a6', items: [['Flutter', 'flutter'], ['Dart', 'dart'], ['QuickJS', undefined, 'the same game core'], ['Mapbox Maps SDK', 'mapbox'], ['sherpa-onnx', 'onnx', 'speech on the device']] as [string, string?, string?][] },
  { title: 'Testing and running it', tint: '#e6b3ff', items: [['Playwright', 'playwright', 'end-to-end'], ['Vitest', 'vitest'], ['Wire simulator', undefined, '10 shifts in ~40 s'], ['Node.js', 'nodedotjs'], ['nginx', 'nginx'], ['Linux', 'linux'], ['GitHub', 'githubactions']] as [string, string?, string?][] },
]

export function GamePage() {
  return (
    <StoryPage>
      <StoryNav />
      <section className={`${s.hero} ${s.heroWide}`}>
        <div className={s.heroCopy}>
          <Rv as="p" className={s.eyebrow}>The game</Rv>
          <Rv as="h1" d={1} className={s.h1}>You are the <em>controller.</em></Rv>
          <Rv as="p" d={2} className={s.lead}>Air traffic control in your browser and on your phone. Real airports, three seats, and your own voice on the radio. Everything around you, the other controllers, the crews, the weather, is run by the game.</Rv>
          <Rv d={3} className={s.ctas}><Link href="/start" className={s.btn}>Play now</Link><a href="#call" className={`${s.btn} ${s.ghost}`}>Follow one call ↓</a></Rv>
        </div>
        <div className={s.heroArt}>
          <div className={s.glow} />
          <div data-par="0.06" style={{ left: 0, right: 0, top: '4%' }}><Rv d={2}><Browser src="/showcase/desk-play.webp" alt="The game in a browser: the 3D map of San Francisco with the flight board" /></Rv></div>
          <div data-par="-0.08" className={s.heroPhoneA}><Rv d={4}><Device kind="iphone" src="/showcase/ios-home.webp" alt="The OpenATC app on an iPhone, opening on the SFO radar" tilt={-4} /></Rv></div>
          <div data-par="-0.12" className={s.heroPhoneB}><Rv d={5}><Device kind="android" src="/showcase/app-play.webp" alt="The OpenATC app on an Android phone: the tower seat at San Francisco" tilt={5} /></Rv></div>
        </div>
      </section>

      <div className={s.badges}>
        <Badge tint="#f5933f" rot={-6} label="real airports"><Count to={6} /></Badge>
        <Badge tint="#f2d16b" rot={4} label="seats: ground, tower, approach"><Count to={3} /></Badge>
        <Badge tint="#9be3a6" rot={-3} label="liveries in the fleet"><Count to={1245} /></Badge>
        <Badge tint="#8fb8ff" rot={6} label="GPUs needed to play"><Count to={0} /></Badge>
        <Badge tint="#e6b3ff" rot={-5} label="MIT licence, open source">Open</Badge>
      </div>

      <Section id="call" eyebrow="01 · One call" title={<>Say it. <em>It flies.</em></>} lead="Air traffic control is a spoken job, and games usually turn it into menus. Here you say the clearance out loud. A small model for each step that listens or decides; a model only ever writes one typed line, like UAL214 C 5000. The rest is rules, the game engine and a safety gate.">
        <Chain steps={CALL} />
        <Rv d={2} className={s.ctas}><Link href="/models" className={`${s.btn} ${s.ghost}`}>How the models were trained →</Link></Rv>
      </Section>

      <div className={s.marquee} aria-hidden><div>{[0, 1].map((r) => <React.Fragment key={r}>{['Cleared to land', 'Push and start approved', 'Hold short of runway two eight left', 'Climb and maintain five thousand', 'Contact departure', 'Line up and wait', 'Turn left heading two seven zero', 'Taxi via alpha, bravo'].map((w) => <span key={w + r}>{w}</span>)}</React.Fragment>)}</div></div>

      <Section eyebrow="02 · What runs itself" title={<>One player. <em>A whole airport</em> around them.</>} lead="You work one seat. The game plays everyone else, and plays them like people.">
        <div className={s.cards}>{AUTO.map(([k, h, p, tag], i) => <Rv key={k} d={i % 3} className={s.card}><span className={s.k}>{k}</span><h3>{h}</h3><p>{p}</p><span className={s.tag}>{tag}</span></Rv>)}</div>
      </Section>

      <Section className={s.rule} eyebrow="03 · Three seats" title={<>Ground, tower, <em>approach.</em></>} lead="Take one, or switch between them in a shift. Every seat is the same airport, the same traffic, seen from a different job.">
        <div className={`${s.split}`}>
          <div>
            <ul className={s.facts}>
              <Rv as="li"><span><b>Ground.</b> Pushbacks and taxi routes, gate to runway and back, on a 3D airport built from real data.</span></Rv>
              <Rv as="li" d={1}><span><b>Tower.</b> Runways: land them, launch them, keep the spacing between a super and the jet behind it.</span></Rv>
              <Rv as="li" d={2}><span><b>Approach.</b> Vector and sequence the arrivals onto final on a live radar, or send them to hold.</span></Rv>
            </ul>
            <Rv d={3} className={s.ctas}><Link href="/learn" className={s.btn}>Learn in ten minutes</Link><Link href="/airports" className={`${s.btn} ${s.ghost}`}>The airports</Link></Rv>
          </div>
          <Rv d={1}><Browser src="/landing/sfo/f/0780.webp" alt="San Francisco at night in the game: the terminals, gates and parked aircraft" /></Rv>
        </div>
      </Section>

      <Section className={s.rule} eyebrow="04 · On your phone" title={<>The whole game, <em>in your pocket.</em></>} lead="On a phone you play in the OpenATC app, one Flutter app for iPhone and Android: held upright, with the 3D map. The same game core as the website runs inside it, the airports and aircraft are packed in, and your voice is recognised on the phone itself.">
        <div className={s.screens}>
          <Rv as="figure"><span className={s.pill}>Open · iPhone</span><Device kind="iphone" src="/showcase/ios-home.webp" alt="The OpenATC app on an iPhone, opening on the SFO radar" tilt={-3} /><figcaption><b>Take the frequency</b>It opens on the live radar at SFO.</figcaption></Rv>
          <Rv as="figure" d={1}><span className={s.pill}>Play · Android</span><Device kind="android" src="/showcase/app-play.webp" alt="A shift in the OpenATC app on Android: the map and the flight cards" /><figcaption><b>Work the traffic</b>Flight cards below, hold to talk.</figcaption></Rv>
          <Rv as="figure" d={2}><span className={s.pill}>Talk · iPhone</span><Device kind="iphone" src="/showcase/ios-voice.webp" alt="The speech model download screen of the OpenATC app on an iPhone" tilt={3} /><figcaption><b>Your voice stays on the phone</b>The speech model downloads once.</figcaption></Rv>
        </div>
        <div className={s.metrics}>
          <Rv className={s.metric}><b>iPhone + Android</b><span>one app from one codebase, built with Flutter for both</span></Rv>
          <Rv d={1} className={s.metric}><b>On device</b><span>speech recognition runs on the phone; your voice never leaves it</span></Rv>
          <Rv d={2} className={s.metric}><b><Count to={136} suf=" MB" /></b><span>the speech model, downloaded once and checked file by file</span></Rv>
          <Rv d={3} className={s.metric}><b>One core</b><span>the same game logic as the website, running in QuickJS inside the app</span></Rv>
        </div>
        <Rv className={s.getApp} id="get-the-app">
          <h3>Not in the App Store or Google Play. <em>Install it yourself.</em></h3>
          <p>OpenATC is free and open source, so the phone app is not sold through a store. You put it on your phone yourself, the way developers do.</p>
          <div className={s.getCols}>
            <div className={s.getCard}>
              <b>Android</b>
              <ol><li>Download <code>OpenATC-android.apk</code> from the newest GitHub release.</li><li>Open it on your phone and allow installing from your browser when Android asks.</li><li>Open OpenATC and take the frequency.</li></ol>
              <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className={s.btn}>Download the APK ↗</a>
            </div>
            <div className={s.getCard}>
              <b>iPhone</b>
              <ol><li>On a Mac with Xcode and Flutter, download the source from GitHub.</li><li>Add your own free Mapbox token, then build the app in the <code>mobile</code> folder.</li><li>Sign it with your Apple ID and run it on your iPhone from Xcode.</li></ol>
              <a href={APP_SRC_URL} target="_blank" rel="noopener noreferrer" className={`${s.btn} ${s.ghost}`}>Build it from the source ↗</a>
            </div>
          </div>
        </Rv>
      </Section>

      <EdgeSection short />

      <Section className={s.rule} eyebrow="05 · What it runs on" title={<>Everything, <em>kept open.</em></>} lead="The whole project is open source under the MIT licence: the game, the models and how they were trained, the phone app and the tests.">
        <Stack groups={STACK} />
      </Section>

      <Section className={s.rule} eyebrow="06 · How it is tested" title={<>Ten shifts in <em>forty seconds.</em></>} lead="Every change to traffic, taxi, runways or the AI controllers runs through a wire simulator: ten full 40-minute sessions of the real game logic at once, nothing drawn. A gate lab drives every stand at every airport, and Playwright plays the game end to end.">
        <div className={s.metrics}>
          <Rv className={s.metric}><b><Count to={10} /></b><span>full sessions per check, on the real game logic</span></Rv>
          <Rv d={1} className={s.metric}><b>~<Count to={40} suf=" s" /></b><span>for all ten, on a quiet machine</span></Rv>
          <Rv d={2} className={s.metric}><b><Count to={6} /></b><span>airports whose every pushback and taxi route is driven</span></Rv>
        </div>
      </Section>

      <section className={s.closer}>
        <Rv as="h2" className={s.h2}>Take the <em>first shift.</em></Rv>
        <Rv d={1} className={s.ctas}><Link href="/start" className={s.btn}>Play now</Link><a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={`${s.btn} ${s.ghost}`}>Source on GitHub ↗</a></Rv>
      </section>
      <SiteFooter />
    </StoryPage>
  )
}
