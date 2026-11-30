'use client'
/* /models: every model that hears, reads, checks or speaks in OpenATC, measured on real air traffic control radio and set
   against well-known models. Numbers: public/reports/models-round6.html (speech round 3 and command round 6, 2026-11-28),
   public/reports/final-state.html, and the training logs. */
import * as React from 'react'
import Link from 'next/link'
import { SiteFooter } from '@/app/_lib/SiteFooter'
import { Chain, Count, Rv, Section, StoryNav, StoryPage, st as s } from './Story'
import { CALL } from './GamePage'
import m from './models.module.css'
import { EdgeSection } from './Edge'

const HF_URL = 'https://huggingface.co/srinath-exe'

/** The round's measured numbers (models-round6 report). */
export const N = {
  realClips: 211,
  oursWer: 3.2, v1Wer: 4.0, whisperBase: 30.5, whisperSmall: 17.5, whisperTurbo: 17.7,
  cmdOurs: 154, cmdBase: 73, cmdSmall: 110, cmdTurbo: 117, cmdWrong: 0,
  realBefore: 105, realAfter: 163,
  hardBefore: 86, hardAfter: 96,
  hours: 190,
}

type Row = [string, string, number, string, boolean?]
function Bars({ rows, max }: { rows: Row[]; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r[2]))
  const ref = React.useRef<HTMLDivElement>(null), [on, setOn] = React.useState(false)
  React.useEffect(() => {
    const el = ref.current; if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect() } }, { threshold: 0.25 })
    io.observe(el); return () => io.disconnect()
  }, [])
  return <div ref={ref} className={m.bars}>{rows.map(([name, sub, v, txt, ours]) => (
    <div key={name} className={`${m.bar} ${ours ? m.ours : ''}`}><span>{name}{sub && <small>{sub}</small>}</span><i style={{ transform: `scaleX(${on ? Math.max(0.012, v / top) : 0})` }} /><b>{txt}</b></div>
  ))}</div>
}

function Film({ src, poster, children }: { src: string; poster: string; children: React.ReactNode }) {
  return (
    <section className={m.film}>
      <video src={src} poster={poster} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" />
      <div className={m.filmCopy}>{children}</div>
    </section>
  )
}

const MODELS = [
  { k: '01 · Hearing it', name: 'ATC-ASR', size: '110M weights · 131 MB · server CPU, browser and phone', text: 'Speech to text, built for the radio. NVIDIA Parakeet TDT 110M, fine-tuned on 190 hours of air traffic control speech: real controllers from three public corpora, and tens of thousands of synthetic calls in many voices and accents, through VHF static, dropouts and calls stepped on by another station.',
    big: <><Count to={3.2} dec={1} suf="%" /></>, bigLabel: 'words wrong on 211 real controller transmissions it never trained on',
    extra: [['0.6%', 'words wrong on a real player’s voice'], ['150 ms', 'to hear a five-second call on a CPU']] },
  { k: '02 · Reading it', name: 'System One', size: '2M weights · 2 MB · in the browser, 0.1–0.2 s', text: 'Text to command. A small transformer trained from scratch, with its own 1,349-piece vocabulary where every ATC word is a single piece. It only runs when the rules cannot read the sentence, and it only ever writes one line.',
    big: <><Count to={163} />/211</>, bigLabel: 'real controller calls turned into the right command; none sent wrong',
    extra: [['96/156', 'hard ground and tower calls: long taxi routes, crossings, intersections'], ['51/60', 'right on an independent exam in everyday wording']] },
  { k: '03 · Checking it', name: 'Safety gate', size: 'one small verifier per command model · < 1 ms', text: 'Decides what happens to each command: send it, ask the controller to confirm, or have the pilot say “say again”. A wrong command sent costs more than a question.',
    big: <><Count to={1.1} dec={1} suf="%" /></>, bigLabel: 'wrong commands sent, down from 15.8% on confidence alone',
    extra: [['0 of 211', 'real controller calls sent wrong'], ['108/115', 'things that were not commands, held back']] },
  { k: '04 · Answering it', name: 'Pilot voice', size: 'Paradee 8M · 8.5 MB · WebAssembly in the tab', text: 'The pilot reads the clearance back, asks when it is unclear, and questions a taxi route that does not work. The voice is third party; the browser runtime and the aviation pronunciations are ours.',
    big: <><Count to={6} suf="×" /></>, bigLabel: 'faster than real time inside a browser tab',
    extra: [['0.06%', 'word error read back on 240 lingo-heavy lines'], ['ATC lexicon', 'so “niner”, “FL240” and “28L” come out right']] },
]

const TRIED: [string, string, string][] = [
  ['A 0.8B model fine-tuned as the command model', '100 / 100', '400× larger; needs a GPU or a cloud server'],
  ['LFM2.5 230M fine-tuned', '97 / 93', 'the same: a cloud path'],
  ['vLLM serving test', '363 requests/s at 64 users', 'proved the cloud path scales; not needed'],
  ['Practice against the game (GRPO)', 'wrong-aircraft errors 74 → 44', 'superseded by free-wording training'],
  ['Masked diffusion language model', '+4 to +7 points on span repair', 'a research piece'],
  ['Moonshine fine-tuned for the browser', '0.3% synthetic, 27.7% on a real voice', 'did not transfer to real speech'],
  ['Large Parakeet 0.6B, two rounds', '1.7% words wrong', 'the 110M beat it'],
  ['Command model at 2M / 11M / 26M', 'within 2 points of each other', 'better data moved accuracy 37 points; size did not'],
]

export function ModelsPage() {
  return (
    <StoryPage>
      <StoryNav />
      <Film src="/showcase/film/land.mp4" poster="/showcase/film/land.jpg">
        <Rv as="p" className={s.eyebrow}>The models</Rv>
        <Rv as="h1" d={1} className={s.h1}>It hears <em>real</em><br />air traffic control.</Rv>
        <Rv as="p" d={2} className={s.lead}>Not just a game&rsquo;s own phrasing. Small models trained for this one job understand real controllers on real radio: accents, static, clipped words, the lot. They run on a CPU, in your browser tab and on your phone. No large language model. No GPU to play.</Rv>
        <Rv d={3} className={s.ctas}><Link href="/start" className={s.btn}>Talk to the planes</Link><a href="#on-device" className={`${s.btn} ${s.ghost}`}>Runs on your device ↓</a></Rv>
      </Film>

      <div className={s.section} style={{ paddingTop: 40 }}>
        <div className={s.metrics} style={{ marginTop: 0 }}>
          <Rv className={s.metric}><b><Count to={N.oursWer} dec={1} suf="%" /></b><span>words wrong on real controllers&rsquo; radio, against {N.whisperTurbo ? `${N.whisperTurbo.toFixed(0)}% for Whisper large-v3-turbo` : 'far more for general models'}</span></Rv>
          <Rv d={1} className={s.metric}><b><Count to={0} /></b><span>wrong commands sent on {N.realClips} real transmissions, straight from the audio</span></Rv>
          <Rv d={2} className={s.metric}><b><Count to={2} /> MB</b><span>the command model: small enough to run in a browser tab in a tenth of a second</span></Rv>
          <Rv d={3} className={s.metric}><b><Count to={N.hours} /> h</b><span>of air traffic speech behind the speech model</span></Rv>
        </div>
      </div>

      <EdgeSection />

      <Section id="chain" className={s.rule} eyebrow="The chain" title={<>A model only ever <em>writes one line.</em></>} lead="Microphone, speech to text, clean-up rules, the game's command parser, and only if the rules fail, the command model. Then the safety gate, the engine, a readback from fixed phrasing, and the pilot's voice. The model never touches the game's state.">
        <Chain steps={CALL} />
      </Section>

      <Section id="versus" className={s.rule} eyebrow="Head to head" title={<>Up against <em>the big names.</em></>} lead={`The same ${N.realClips} recordings for every model: real controllers from the ATCO2, UWB-ATCC and ATCOSIM corpora (Czech, Swiss and European radio, held out from all training). Whisper gets the callsigns on frequency in its prompt, the same help ours gets.`}>
        <div className={m.vs}>
          <div className={m.vsBlock}>
            <h3>Words wrong on real ATC radio</h3><p>Lower is better.</p>
            <Bars rows={[
              ...(N.whisperBase ? [['Whisper base.en', 'OpenAI · 74M', N.whisperBase, `${N.whisperBase.toFixed(1)}%`] as Row] : []),
              ['Whisper small.en', 'OpenAI · 244M', N.whisperSmall, `${N.whisperSmall.toFixed(1)}%`],
              ...(N.whisperTurbo ? [['Whisper large-v3-turbo', 'OpenAI · 809M', N.whisperTurbo, `${N.whisperTurbo.toFixed(1)}%`] as Row] : []),
              ['ATC-ASR, last round', 'ours · 110M', N.v1Wer, `${N.v1Wer.toFixed(1)}%`],
              ['ATC-ASR', 'ours · 110M', N.oursWer, `${N.oursWer.toFixed(1)}%`, true],
            ]} />
          </div>
          <div className={m.vsBlock}>
            <h3>Real calls turned into the right command, from the audio</h3><p>Higher is better. Same game, same rules and command model; only the ears change.</p>
            <Bars max={N.realClips} rows={[
              ['Whisper base.en', 'OpenAI · 74M · 2 sent wrong', N.cmdBase, `${N.cmdBase}/${N.realClips}`],
              ['Whisper small.en', 'OpenAI · 244M · 3 sent wrong', N.cmdSmall, `${N.cmdSmall}/${N.realClips}`],
              ...(N.cmdTurbo ? [['Whisper large-v3-turbo', 'OpenAI · 809M · 1 sent wrong', N.cmdTurbo, `${N.cmdTurbo}/${N.realClips}`] as Row] : []),
              ['ATC-ASR', 'ours · 110M · none sent wrong', N.cmdOurs, `${N.cmdOurs}/${N.realClips}`, true],
            ]} />
          </div>
          <div className={m.vsBlock}>
            <h3>What training on ATC speech does</h3><p>The same 110M network, as NVIDIA released it and after our training, on each corpus&rsquo;s own test set. Words wrong, lower is better.</p>
            <Bars rows={[
              ['Stock, UWB-ATCC', 'Czech approach and tower', 79.8, '79.8%'], ['Ours, UWB-ATCC', '', 17.8, '17.8%', true],
              ['Stock, ATCO2', 'many airports, noisy', 60.8, '60.8%'], ['Ours, ATCO2', '', 23.4, '23.4%', true],
              ['Stock, ATCOSIM', 'European controllers', 39.7, '39.7%'], ['Ours, ATCOSIM', '', 2.3, '2.3%', true],
            ]} />
          </div>
        </div>
      </Section>

      {MODELS.map((x, i) => (
        <Section key={x.name} className={s.rule} eyebrow={x.k} title={<>{x.name}<em>.</em></>}>
          <div className={`${s.split} ${i % 2 ? s.flip : ''}`} style={{ marginTop: 28 }}>
            <div>
              <Rv as="p" className={s.lead} style={{ marginTop: 0 }}>{x.text}</Rv>
              <Rv as="p" d={1} className={s.eyebrow} style={{ marginTop: 22, color: 'rgba(243,239,230,.5)' }}>{x.size}</Rv>
            </div>
            <div className={s.metrics} style={{ marginTop: 0 }}>
              <Rv className={s.metric} style={{ gridColumn: '1 / -1' }}><b style={{ color: 'var(--o)' }}>{x.big}</b><span>{x.bigLabel}</span></Rv>
              {x.extra.map(([b, l], j) => <Rv key={l} d={j + 1} className={s.metric}><b style={{ fontSize: 'clamp(28px,2.6vw,40px)' }}>{b}</b><span>{l}</span></Rv>)}
            </div>
          </div>
        </Section>
      ))}

      <Section className={s.rule} eyebrow="Real radio" title={<>Built from what controllers <em>actually say.</em></>} lead="Real controllers wrap every instruction in the rest of radio life: a greeting, the unit naming itself, the wind, a 'roger' first, a rate of descent tacked on, flight levels said in hundreds, airlines the game has never flown. We measured that on public recordings and taught the rules and the command model all of it.">
        <div className={s.split}>
          <Rv className={m.say}>&ldquo;lufthansa four three nine three, <em>good afternoon</em>, descend flight level two eight zero, <em>your rate of descent not above one eight zero zero feet</em>&rdquo;<small>→ DLH4393 descend FL280. The greeting and the rate are radio life, not a second command.</small></Rv>
          <div className={m.bigvs}>
            <Rv><span className={m.from}>{N.realBefore}</span><span className={m.to}><Count to={N.realAfter} /></span><p>of {N.realClips} real controller calls understood, before and after. Wrong sends stayed at zero.</p></Rv>
            <Rv d={1}><span className={m.from}>{N.hardBefore}</span><span className={m.to}><Count to={N.hardAfter} /></span><p>of 156 hard ground and tower calls: routes, crossings, intersection departures.</p></Rv>
          </div>
        </div>
      </Section>

      <Section className={s.rule} eyebrow="Hard ground work" title={<>The taxi call <em>nobody wants to read back.</em></>} lead="Long routes said in one breath, two runways crossed, an intersection departure, a land-and-hold-short, a give-way to traffic crossing ahead. Each is its own exam at the game's six airports, with their real runways and taxiways.">
        <div className={s.split}>
          <Rv className={m.say}>&ldquo;all nippon two eight five, taxi runway zero five via <em>echo three, kilo one, charlie three, hotel three, tango three</em>, <em>cross</em> zero four&rdquo;<small>→ five taxiways in order and one runway crossing, kept as one clearance.</small></Rv>
          <Rv className={m.say}>&ldquo;speedbird two one, runway two eight left <em>at mike one</em>, line up and wait&rdquo;<small>→ an intersection departure: the aircraft lines up from M1, not the full length.</small></Rv>
        </div>
      </Section>

      <Section className={s.rule} eyebrow="Pilots talk back" title={<>When it is not clear, <em>they ask.</em></>} lead="A real pilot does not fly a clearance they did not catch. Neither do these. When the models are unsure, the pilot asks on the radio instead of the screen showing an error, and a crew new to the airport asks which way to go.">
        <div className={m.talk}>
          <Rv className={`${m.msg} ${m.me}`}><span>You</span>speedbird two three, descend … five thousand</Rv>
          <Rv d={1} className={m.msg}><span>Speedbird 23</span>Confirm descend and maintain five thousand, Speedbird two three?</Rv>
          <Rv d={2} className={`${m.msg} ${m.me}`}><span>You</span>Affirm</Rv>
          <Rv d={3} className={`${m.msg} ${m.me}`}><span>You</span>united four five six, taxi to runway two eight right</Rv>
          <Rv d={4} className={m.msg}><span>United 456</span>Do we go via lima or bravo?</Rv>
        </div>
      </Section>

      <Section className={s.rule} eyebrow="Training the ears" title={<>Trained on <em>bad radio</em>, on purpose.</>} lead="Every training call was heard two different ways: as spoken, through the game's radio, a laptop microphone, a phone line, and the new harsh ones. Sixteen thousand new calls were spoken for this round in many voices, a third of them fast and a third with Spanish, French, Hindi, Italian or Portuguese accents.">
        <Rv className={m.conds}>
          <span><b>VHF</b>heavy static with carrier dropouts</span><span><b>stepped on</b>a second station keying up underneath</span><span><b>clipped</b>an overdriven microphone</span>
          <span><b>radio</b>300–3,400 Hz, squelch</span><span><b>laptop</b>fan noise and room echo</span><span><b>phone</b>8 kHz telephone band</span><span><b>fast</b>up to 1.4× speed</span>
        </Rv>
        <div className={s.cards}>
          <Rv className={s.card}><span className={s.k}>DATA</span><h3><Count to={190} /> hours</h3><p>Of ATC speech: real controllers from public corpora plus synthetic calls built from real-world phrasing and the game&rsquo;s hard ground work.</p></Rv>
          <Rv d={1} className={s.card}><span className={s.k}>COMMAND DATA</span><h3><Count to={205000} /> situations</h3><p>Simulated from the game across 11 airports, rendered into the many ways people actually say a clearance.</p></Rv>
          <Rv d={2} className={s.card}><span className={s.k}>VOCABULARY</span><h3><Count to={1349} /> pieces</h3><p>A tokenizer built for the job: every ATC word is a single piece, so a 2M model has room to think.</p></Rv>
          <Rv className={s.card}><span className={s.k}>SPEED</span><h3>4.5× and 7×</h3><p>Faster answers from a key-value cache written by hand, and from reusing the prompt between calls.</p></Rv>
          <Rv d={1} className={s.card}><span className={s.k}>SIZE SWEEP</span><h3>2M · 11M · 26M</h3><p>Within 2 points of each other. Better data moved accuracy 37 points; size did not.</p></Rv>
          <Rv d={2} className={s.card}><span className={s.k}>HOTWORDS</span><h3>+15.5 points</h3><p>Biasing speech recognition toward the callsigns on frequency, with the same model.</p></Rv>
        </div>
      </Section>

      <Section className={s.rule} eyebrow="Tried, not shipped" title={<>What we ran <em>and left out.</em></>} lead="Some of these scored higher. They needed a GPU or a cloud server to play, and the point was a game that runs on what you already have.">
        <Rv className={s.tableWrap}><table className={s.table}><thead><tr><th>Experiment</th><th>Result</th><th>Why not shipped</th></tr></thead><tbody>{TRIED.map(([a, b, c]) => <tr key={a}><td>{a}</td><td>{b}</td><td>{c}</td></tr>)}</tbody></table></Rv>
      </Section>

      <Section className={s.rule} eyebrow="Not right yet" title={<>What is <em>still hard.</em></>}>
        <ul className={s.facts}>
          <Rv as="li"><span><b>Noisy real radio</b> is still the hardest: about one word in five is wrong on the noisiest public recordings. The command chain asks rather than guesses, so those become a &ldquo;say again&rdquo;, not a wrong command.</span></Rv>
          <Rv as="li" d={1}><span><b>Licences.</b> The speech model was fine-tuned partly on datasets with non-commercial licences: fine for a free game; a commercial release would retrain on synthetic audio only.</span></Rv>
          <Rv as="li" d={2}><span><b>More real voices.</b> Players can give their radio calls to train the next speech model, opt-in only and deleted after training.</span></Rv>
        </ul>
      </Section>

      <section className={s.closer}>
        <Rv as="h2" className={s.h2}>Hear it <em>for yourself.</em></Rv>
        <Rv d={1} className={s.ctas}><Link href="/start" className={s.btn}>Play and talk</Link><a href={HF_URL} target="_blank" rel="noopener noreferrer" className={`${s.btn} ${s.ghost}`}>Weights on Hugging Face ↗</a><a href="/reports/models-round6.html" className={`${s.btn} ${s.ghost}`}>The full report</a></Rv>
      </section>
      <SiteFooter />
    </StoryPage>
  )
}
