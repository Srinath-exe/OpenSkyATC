'use client'
/* "On your device": the edge-model story, used on /models (full) and /game (short). Every number is measured or comes
   from the model files: sizes from public/models, memory from src/lib/models/manager.ts (estimates: weights plus the
   runtime's working set), speed from the model's quant_check.json (command model, 300 commands) and the models-round6
   report (speech, pilot voice). Comparison sizes are the public fp16 checkpoints. */
import * as React from 'react'
import Link from 'next/link'
import { Browser, Count, Device, Rv, st as s } from './Story'
import e from './edge.module.css'

/** One model as it runs on the device. */
const SPECS = [
  { name: 'ATC-ASR', job: 'hears you', params: '110M', mb: 136, ram: 450, speed: '0.15 s', speedSub: 'for a 5 s call, on a CPU', web: 'ONNX Runtime Web · Web Worker', phone: 'sherpa-onnx, native', tint: '#5cffb0' },
  { name: 'System One', job: 'reads you', params: '2M', mb: 2.1, ram: 15, speed: '58 ms', speedSub: 'median, 300 commands', web: 'Our own TypeScript engine', phone: 'Dart port of the same engine', tint: '#f5933f' },
  { name: 'Safety gate', job: 'checks it', params: 'tiny', mb: 0.07, ram: 1, speed: '< 1 ms', speedSub: 'per command', web: 'Plain JavaScript', phone: 'Same, in the core', tint: '#8fb8ff' },
  { name: 'Paradee 8M', job: 'answers you', params: '8M', mb: 8.2, ram: 90, speed: '6×', speedSub: 'faster than real time in a tab', web: 'ONNX Runtime Web', phone: 'The phone’s own voice', tint: '#e7a6ff' },
]
const TOTAL_MB = SPECS.reduce((a, m) => a + m.mb, 0), TOTAL_RAM = SPECS.reduce((a, m) => a + m.ram, 0)

/** Download size, MB: what a general model would cost against ours. */
const SIZE_ROWS: { group: string; rows: [string, string, number, boolean?][] }[] = [
  { group: 'Hearing the radio', rows: [['Whisper large-v3-turbo', '809M · 17.7% words wrong', 1620], ['Whisper small', '244M · 17.5% words wrong', 484], ['ATC-ASR (ours)', '110M · 3.2% words wrong', 136, true]] },
  { group: 'Reading the command', rows: [['0.8B model, fine-tuned (we tried it)', 'needs a GPU or a server', 1600], ['LFM2.5 230M, fine-tuned', 'the same: a cloud path', 460], ['System One (ours)', '2M · runs in the tab', 2.1, true]] },
]
const fmtMB = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} GB` : v >= 10 ? `${Math.round(v)} MB` : `${v.toFixed(1)} MB`)

const HOW: [string, string][] = [
  ['int8', 'Weights stored as 8-bit integers: four times smaller, and the command model keeps 95.0% exact (95.3% at full precision).'],
  ['0 runtimes', 'The command model runs on our own 440-line TypeScript transformer. No ONNX, no WebGPU, nothing to install.'],
  ['1,349 tokens', 'Its own vocabulary, where every ATC word is a single piece. Short sequences mean fast answers on any CPU.'],
  ['Rules first', 'Most calls are read by rules that cost nothing. The model only wakes when the rules cannot read the sentence.'],
  ['Off the main thread', 'Speech decodes in a Web Worker, so the radar never stutters while you talk.'],
  ['Download once', 'Models sit in the browser’s Cache Storage or the app’s files. After that, no connection needed.'],
  ['2M ≈ 26M', 'We trained 2M, 11M and 26M versions: within 2 points of each other. Better data moved accuracy 37 points. Size did not.'],
  ['One model, two homes', 'The same files run in a browser tab and natively on a phone. Nothing is retrained for either.'],
]

function useSeen<T extends HTMLElement>() {
  const ref = React.useRef<T>(null), [on, setOn] = React.useState(false)
  React.useEffect(() => {
    const el = ref.current; if (!el) return
    const io = new IntersectionObserver(([x]) => { if (x.isIntersecting) { setOn(true); io.disconnect() } }, { threshold: 0.2 })
    io.observe(el); return () => io.disconnect()
  }, [])
  return [ref, on] as const
}

/** The devices, offline, with what runs on them. */
function Stage() {
  return (
    <div className={e.stage}>
      <div className={e.desk}><Browser src="/showcase/desk-play.webp" alt="OpenATC in a browser tab" /></div>
      <div className={e.phoneA}><Device kind="android" src="/showcase/app-play.webp" alt="OpenATC on an Android phone" tilt={4} /></div>
      <div className={e.phoneB}><Device kind="iphone" src="/showcase/ios-voice.webp" alt="The speech model downloading on an iPhone" tilt={-4} /></div>
      <div className={e.offline} aria-hidden="true">
        <span className={e.plane}><svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" /></svg></span>
        Airplane mode <b>still talking</b>
      </div>
      <div className={e.cloud} aria-hidden="true">
        <svg viewBox="0 0 48 32" width="44" height="30"><path d="M14 28h22a9 9 0 0 0 1-17.9A12 12 0 0 0 14.3 9 9.5 9.5 0 0 0 14 28z" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M6 30 42 2" stroke="#ff6b6b" strokeWidth="2.5" strokeLinecap="round" /></svg>
        <span>No server<br />in the loop</span>
      </div>
      <div className={e.hud}>
        <div className={e.hudHead}><i />Running on this device</div>
        {SPECS.map((m) => (
          <div key={m.name} className={e.hudRow} style={{ ['--t' as string]: m.tint }}>
            <b>{m.name}</b><span>{m.job}</span><em>{fmtMB(m.mb)}</em><small>{m.speed}</small>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Size against the big general models: ours barely shows. */
function Sizes() {
  const [ref, on] = useSeen<HTMLDivElement>()
  return (
    <div ref={ref} className={e.sizes}>
      {SIZE_ROWS.map((g) => {
        const top = Math.max(...g.rows.map((r) => r[2]))
        return (
          <div key={g.group} className={e.sizeGroup}>
            <h3>{g.group}</h3>
            {g.rows.map(([name, sub, v, ours]) => (
              <div key={name} className={`${e.sizeRow} ${ours ? e.ours : ''}`}>
                <span>{name}<small>{sub}</small></span>
                <i><u style={{ transform: `scaleX(${on ? Math.max(0.004, v / top) : 0})` }} /></i>
                <b>{fmtMB(v)}</b>
              </div>
            ))}
            <p className={e.times}>{(top / g.rows[g.rows.length - 1][2]).toFixed(0)}× smaller than the biggest here</p>
          </div>
        )
      })}
    </div>
  )
}

/** All of it in a phone's memory. */
function Memory() {
  const [ref, on] = useSeen<HTMLDivElement>()
  const PHONE = 6000
  return (
    <div ref={ref} className={e.mem}>
      <div className={e.memHead}><span>A 6 GB phone&rsquo;s memory</span><span>all four models: about <b>{Math.round(TOTAL_RAM)} MB</b>, {Math.round(TOTAL_RAM / PHONE * 100)}%</span></div>
      <div className={e.memBar}>
        {SPECS.map((m, i) => <i key={m.name} title={`${m.name}: about ${m.ram} MB`} style={{ background: m.tint, width: on ? `${m.ram / PHONE * 100}%` : 0, transitionDelay: `${i * 0.15}s` }} />)}
      </div>
      <div className={e.memKey}>{SPECS.map((m) => <span key={m.name}><i style={{ background: m.tint }} />{m.name} <b>~{m.ram} MB</b></span>)}</div>
    </div>
  )
}

export function EdgeSection({ short = false }: { short?: boolean }) {
  return (
    <section id="on-device" className={`${s.section} ${e.wrap}`}>
      <Rv as="p" className={s.eyebrow}>Edge AI · on your device</Rv>
      <Rv as="h2" d={1} className={s.h2}>No cloud. No GPU.<br /><em>The AI runs on your phone.</em></Rv>
      <Rv as="p" d={2} className={s.lead}>Every model that hears you, reads you, checks you and answers you runs where you are: in a browser tab or on a phone. {Math.round(TOTAL_MB)} MB for all of them, downloaded once, cached, then working without a connection. Your voice can stay on the device.</Rv>

      <Rv d={2}><Stage /></Rv>

      <div className={`${s.metrics} ${e.big}`}>
        <Rv className={s.metric}><b><Count to={Math.round(TOTAL_MB)} /> MB</b><span>every model the game uses, together, int8</span></Rv>
        <Rv d={1} className={s.metric}><b><Count to={2} /> MB</b><span>the command model: about the size of one phone photo</span></Rv>
        <Rv d={2} className={s.metric}><b><Count to={58} /> ms</b><span>to turn your words into a command, on the device&rsquo;s CPU</span></Rv>
        <Rv d={3} className={s.metric}><b><Count to={0} /></b><span>GPUs, API keys or servers needed to understand you</span></Rv>
      </div>

      {!short && <>
        <Rv as="h3" className={e.sub}>Each model, as it runs on your device</Rv>
        <div className={e.specs}>
          {SPECS.map((m, i) => (
            <Rv key={m.name} d={i} className={e.spec} style={{ ['--t' as string]: m.tint }}>
              <div className={e.specTop}><b>{m.name}</b><span>{m.params} · {m.job}</span></div>
              <div className={e.specNums}>
                <div><em>{fmtMB(m.mb)}</em><small>download</small></div>
                <div><em>~{m.ram} MB</em><small>memory</small></div>
                <div><em>{m.speed}</em><small>{m.speedSub}</small></div>
              </div>
              <div className={e.where}>
                <span><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="2.5" y="4" width="19" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M8 20h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>{m.web}</span>
                <span><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M10.5 18.5h3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>{m.phone}</span>
              </div>
            </Rv>
          ))}
        </div>

        <Rv as="h3" className={e.sub}>A speck next to the general models</Rv>
        <Rv><Sizes /></Rv>
        <p className={e.fine}>Download size at the precision each model ships in (ours int8, the others fp16). Words wrong measured on the same 211 real controller transmissions.</p>

        <Rv as="h3" className={e.sub}>Everything loaded at once</Rv>
        <Rv><Memory /></Rv>
        <p className={e.fine}>Memory is an estimate: the weights plus each runtime&rsquo;s working set. The game shows the real numbers for your device in Settings › AI models.</p>

        <Rv as="h3" className={e.sub}>How it got this small</Rv>
        <div className={e.how}>{HOW.map(([k, t], i) => <Rv key={k} d={i % 4} className={e.howCard}><b>{k}</b><span>{t}</span></Rv>)}</div>
        <p className={e.fine}>Speech runs on the device by default, on a phone and in a browser. A browser fetches the speech model in the background the first time you play (not on Data Saver, a slow connection or a device under 4 GB); until it lands, the same model on our server hears you. The command model and the safety gate always run on your device.</p>
      </>}
      {short && <Rv className={s.ctas} style={{ marginTop: 28 }}><Link href="/models#on-device" className={`${s.btn} ${s.ghost}`}>How the models fit on a phone →</Link></Rv>}
    </section>
  )
}
