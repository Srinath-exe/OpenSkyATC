'use client'
/* /lab/loaders: ten candidates for the site's first-load screen, side by side. Each one gets the same fake load (0 to 100 %
   over about four seconds, a beat at 100 %, its exit) on a loop; click one to see it full screen. The chosen one replaces
   the landing's RadarLoader (src/app/landing/RadarLoader.tsx). */
import * as React from 'react'
import { PixelLanding } from '@/components/atc/PixelLanding'
import { LogoMark } from '@/design'
import s from './loaders.module.css'

const O = '#f5933f'
type P = { p: number; done: boolean }

/** p goes 0 -> 1 with the stalls a real load has, then done for 1.4 s, then again. */
function useLoad(seed: number): P {
  const [st, set] = React.useState<P>({ p: 0, done: false })
  React.useEffect(() => {
    let raf = 0; const t0 = performance.now() + seed * 137, L = 4200, H = 1500
    const f = (t: number) => {
      raf = requestAnimationFrame(f)
      const k = ((t - t0) % (L + H) + L + H) % (L + H)
      if (k > L) { set((o) => (o.done && o.p === 1 ? o : { p: 1, done: true })); return }
      const a = k / L, stall = a < 0.3 ? a / 0.3 * 0.42 : a < 0.45 ? 0.42 + (a - 0.3) / 0.15 * 0.06 : a < 0.8 ? 0.48 + (a - 0.45) / 0.35 * 0.4 : 0.88 + (a - 0.8) / 0.2 * 0.12
      set({ p: Math.min(1, stall), done: false })
    }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [seed])
  return st
}
const pct = (p: number) => `${Math.round(p * 100)}`
const STEPS = ['Loading the map', 'Building the airfield', 'Placing the traffic', 'Tuning the radio', 'Cleared to play']
const step = (p: number, done: boolean) => (done ? STEPS[4] : STEPS[Math.min(3, Math.floor(p * 4))])

/** A canvas that redraws every frame with (ctx, w, h, t, p). */
function Canvas({ draw, p, done, pixel }: { draw: (c: CanvasRenderingContext2D, w: number, h: number, t: number, p: number, done: boolean) => void; p: number; done: boolean; pixel?: boolean }) {
  const ref = React.useRef<HTMLCanvasElement>(null), pr = React.useRef({ p, done }); pr.current = { p, done }
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return; const c = cv.getContext('2d'); if (!c) return
    let raf = 0; const t0 = performance.now()
    const f = (t: number) => {
      raf = requestAnimationFrame(f)
      const dpr = pixel ? 1 : Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr) }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); draw(c, w, h, (t - t0) / 1000, pr.current.p, pr.current.done)
    }
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf)
  }, [draw, pixel])
  return <canvas ref={ref} className={s.cv} style={pixel ? { imageRendering: 'pixelated' } : undefined} />
}

/* ---------- 1 · Radar sweep (what the landing has now, simplified) ---------- */
const radar = (c: CanvasRenderingContext2D, w: number, h: number, t: number, p: number, done: boolean) => {
  c.fillStyle = '#050807'; c.fillRect(0, 0, w, h)
  const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42
  c.strokeStyle = 'rgba(92,255,176,.16)'; c.lineWidth = 1
  for (const k of [0.33, 0.66, 1]) { c.beginPath(); c.arc(cx, cy, R * k, 0, 7); c.stroke() }
  const a = t * (done ? 6 : 2.4)
  const g = c.createConicGradient(a - 0.9, cx, cy); g.addColorStop(0, 'rgba(92,255,176,0)'); g.addColorStop(0.14, 'rgba(92,255,176,.22)'); g.addColorStop(0.15, 'rgba(92,255,176,0)')
  c.fillStyle = g; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill()
  for (let i = 0; i < 9; i++) { const b = i * 2.39, r = R * (0.3 + (i * 0.083) % 0.65), d = ((a - b) % 6.283 + 6.283) % 6.283, al = Math.max(0, 1 - d / 5); c.fillStyle = `rgba(${i % 3 ? '92,255,176' : '255,184,77'},${al})`; c.fillRect(cx + Math.sin(b) * r - 2, cy - Math.cos(b) * r - 2, 4, 4) }
  c.strokeStyle = O; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R * 0.18, -Math.PI / 2, -Math.PI / 2 + p * 6.283); c.stroke()
  c.fillStyle = '#e8fff2'; c.font = `500 ${Math.round(R * 0.1)}px ui-monospace, monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(pct(p), cx, cy)
}
function V1({ p, done }: P) { return <div className={s.full}><Canvas draw={radar} p={p} done={done} /></div> }

/* ---------- 2 · Pixel landing (the map's own loader) ---------- */
function V2({ p, done }: P) {
  return (
    <div className={`${s.full} ${s.center}`} style={{ background: '#0b0b0c' }}>
      <div className={s.stack}><div className={s.pixWrap}><PixelLanding scale={5} /></div>
        <b className={s.icao}>OpenATC</b><span className={s.sub}>Air traffic control, by voice</span>
        <span className={s.stepO}>{step(p, done)}<i>{done ? '' : ` · ${pct(p)}%`}</i></span>
      </div>
    </div>
  )
}

/* ---------- 3 · Pixel landing, tied to the load: the jet is on final until 100 %, touches down at the end ---------- */
const PW = 96, PH = 48
const PLANE = ['W...............', 'WW..............', 'WWWWWWWWWWWWWW..', 'WooooooooooooWW.', '.WWWWWWWWWWWWWWW', '.....gggg.......']
const pixFinal = (c: CanvasRenderingContext2D, w: number, h: number, t: number, p: number, done: boolean) => {
  const k = Math.max(1, Math.floor(Math.min(w / PW, h / PH))), ox = Math.floor((w - PW * k) / 2), oy = Math.floor((h - PH * k) / 2)
  c.fillStyle = '#08090b'; c.fillRect(0, 0, w, h)
  const px = (x: number, y: number, col: string) => { c.fillStyle = col; c.fillRect(ox + x * k, oy + y * k, k, k) }
  for (let i = 0; i < 30; i++) px((i * 37) % PW, (i * 23) % 26, `rgba(255,255,255,${0.15 + 0.5 * ((Math.sin(t * 2 + i) + 1) / 2) * (i % 3 === 0 ? 1 : 0.3)})`)
  const RWY = 36, THR = 40
  for (let x = 0; x < PW; x++) px(x, RWY + 2, '#101114')
  for (let x = THR; x < PW; x++) { px(x, RWY + 1, (x - THR) % 4 === 1 ? '#5a5c62' : '#2a2b2e'); if ((x - THR) % 6 === 0) px(x, RWY, '#ffd58a') }
  const rab = Math.floor(((t * 1.6) % 1) * 12); for (let i = 0; i < 12; i++) px(THR - 26 + i * 2, RWY + 1, i === rab ? '#fff' : 'rgba(255,255,255,.3)')
  const e = done ? 1 : p * 0.94
  const x = -16 + (THR + 4 + 16) * e, y = 4 + (RWY - 10) * e
  PLANE.forEach((row, r) => { for (let q = 0; q < row.length; q++) if (row[q] !== '.') px(Math.floor(x) + q, Math.round(y) + r, row[q] === 'o' ? O : row[q] === 'g' ? '#8a8d93' : '#ececee') })
  if ((t * 3) % 1 < 0.5) px(Math.floor(x) + 8, Math.round(y) + 5, '#ff5a4e')
  c.fillStyle = '#fff'; c.font = `500 ${k * 3}px ui-monospace, monospace`; c.textAlign = 'left'; c.textBaseline = 'top'
  c.fillText(done ? 'TOUCHDOWN' : `${Math.round((1 - p) * 3000)} FT`, ox + 2 * k, oy + (PH - 7) * k)
  c.textAlign = 'right'; c.fillStyle = O; c.fillText(`${pct(p)}%`, ox + (PW - 2) * k, oy + (PH - 7) * k)
}
function V3({ p, done }: P) { return <div className={s.full}><Canvas draw={pixFinal} p={p} done={done} pixel /></div> }

/* ---------- 4 · The fin: the logo fills from the bottom with the load ---------- */
function V4({ p, done }: P) {
  return (
    <div className={`${s.full} ${s.center}`} style={{ background: '#0b0b0c' }}>
      <div className={s.stack} style={{ alignItems: 'center' }}>
        <div className={s.fin} style={{ ['--p' as string]: done ? 1 : p }}><span className={s.finGhost}><LogoMark size={120} /></span><span className={s.finFill}><LogoMark size={120} /></span></div>
        <b className={s.word}>Open<span style={{ color: O }}>ATC</span></b>
        <span className={s.bar}><i style={{ transform: `scaleX(${p})` }} /></span>
      </div>
    </div>
  )
}

/* ---------- 5 · Runway lights: the centreline lights up towards the horizon, then the approach strobe runs ---------- */
const runway = (c: CanvasRenderingContext2D, w: number, h: number, t: number, p: number, done: boolean) => {
  const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#05060a'); sky.addColorStop(0.55, '#121626'); sky.addColorStop(0.56, '#07080b'); sky.addColorStop(1, '#030304')
  c.fillStyle = sky; c.fillRect(0, 0, w, h)
  const hy = h * 0.55, vx = w / 2, N = 26, K = 14
  // depth 0 (at your feet) to 1 (the far end): seen through a camera above the threshold
  const at = (i: number, side: number) => { const d = 1 + (i / N) * K, y = hy + (h * 1.02 - hy) / d, half = (w * 0.34) / d; return [vx + side * half, y, 1 / d] as const }
  const [a1, b1] = at(0, -1), [c1, d1] = at(N, -1), [e1, f1] = at(N, 1), [g1, h1] = at(0, 1)
  c.fillStyle = 'rgba(38,40,46,.95)'; c.beginPath(); c.moveTo(a1, b1); c.lineTo(c1, d1); c.lineTo(e1, f1); c.lineTo(g1, h1); c.fill()
  for (let i = 0; i < N; i++) {
    const on = done || i / N < p, [lx, ly, sc] = at(i, -1), [rx] = at(i, 1), r = Math.max(1, 7 * sc)
    c.fillStyle = on ? '#ffe3a6' : 'rgba(255,255,255,.08)'; for (const x of [lx, rx]) { c.beginPath(); c.arc(x, ly, r, 0, 7); c.fill() }
    c.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,.05)'; c.beginPath(); c.arc(vx, ly, r * 0.75, 0, 7); c.fill()
  }
  if (done) { const i = N - 1 - Math.floor((t * 14) % N), [, ly, sc] = at(i, -1); c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 24; c.beginPath(); c.arc(vx, ly, Math.max(2, 12 * sc), 0, 7); c.fill(); c.shadowBlur = 0 }
  c.fillStyle = '#fff'; c.font = `500 ${Math.round(h * 0.06)}px ui-monospace, monospace`; c.textAlign = 'center'; c.fillText(done ? 'RUNWAY 28R · CLEARED TO LAND' : `RUNWAY 28R · ${pct(p)}%`, vx, h * 0.3)
}
function V5({ p, done }: P) { return <div className={s.full}><Canvas draw={runway} p={p} done={done} /></div> }

/* ---------- 6 · A flight strip printing ---------- */
function V6({ p, done }: P) {
  const rows = [['UAL214', 'B738', 'KSFO → KJFK'], ['DAL40', 'A321', 'KSFO → KATL'], ['UAE226', 'A388', 'KSFO → OMDB'], ['SIA31', 'A359', 'KSFO → WSSS']]
  const n = done ? 4 : Math.floor(p * 4.4)
  return (
    <div className={`${s.full} ${s.center}`} style={{ background: '#0d0e10' }}>
      <div className={s.bay}>
        <p className={s.bayHead}><span>STRIP BAY · KSFO</span><span>{done ? 'READY' : `${pct(p)}%`}</span></p>
        {rows.map((r, i) => <div key={r[0]} className={s.strip} data-on={i < n || undefined} style={{ ['--i' as string]: i }}><b>{r[0]}</b><span>{r[1]}</span><span>{r[2]}</span><em>{i < n ? '✓' : ''}</em></div>)}
      </div>
    </div>
  )
}

/* ---------- 7 · Split-flap board ---------- */
const FLAP = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 '
function V7({ p, done }: P) {
  const goal = done ? 'CLEARED  TO  PLAY' : 'OPENATC   LOADING'
  const [, tick] = React.useState(0); React.useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 70); return () => clearInterval(i) }, [])
  const settled = done ? goal.length : Math.floor(p * goal.length)
  return (
    <div className={`${s.full} ${s.center}`} style={{ background: '#0a0a0b' }}>
      <div className={s.stack} style={{ alignItems: 'center' }}>
        <div className={s.flaps}>{goal.split('').map((ch, i) => <span key={i} className={s.flap}>{i < settled ? ch : FLAP[Math.floor(Math.random() * FLAP.length)]}</span>)}</div>
        <span className={s.sub}>{step(p, done)} · {pct(p)}%</span>
      </div>
    </div>
  )
}

/* ---------- 8 · ATIS on the radio: a waveform and the words as they are said ---------- */
function V8({ p, done }: P) {
  const words = 'San Francisco information Alpha. Runways two eight left and right in use. Wind two eight zero at one six. Advise on initial contact you have Alpha.'.split(' ')
  const n = done ? words.length : Math.floor(p * words.length)
  return (
    <div className={`${s.full} ${s.center}`} style={{ background: '#0b0b0c' }}>
      <div className={s.stack} style={{ maxWidth: '80%' }}>
        <span className={s.stepO}>ATIS · 135.45 · {done ? 'ON FREQUENCY' : `${pct(p)}%`}</span>
        <div className={s.wave} data-on={!done || undefined}>{Array.from({ length: 48 }, (_, i) => <i key={i} style={{ ['--h' as string]: (0.2 + 0.8 * Math.abs(Math.sin(i * 1.3) * Math.cos(i * 0.4))).toFixed(2), animationDelay: `${-(i % 9) * 0.1}s` }} />)}</div>
        <p className={s.atis}>{words.map((w, i) => <span key={i} style={{ opacity: i < n ? 1 : 0.14 }}>{w} </span>)}</p>
      </div>
    </div>
  )
}

/* ---------- 9 · Altimeter: winding down to the ground ---------- */
function V9({ p, done }: P) {
  const alt = done ? 0 : Math.round((1 - p) * 10000), tape = Array.from({ length: 23 }, (_, i) => 11000 - i * 500)
  return (
    <div className={`${s.full} ${s.center}`} style={{ background: 'radial-gradient(80% 80% at 50% 40%, #121624, #06070b)' }}>
      <div className={s.alt}>
        <div className={s.altTape}><span className={s.altPtr} aria-hidden /><div style={{ transform: `translateY(${-((11000 - alt) / 500) * 2.2 + 35 - 1.1}cqh)` }}>{tape.map((a) => <span key={a} data-major={a % 1000 === 0 || undefined}>{a % 1000 === 0 ? a : '—'}</span>)}</div></div>
        <div className={s.altBox}><small>ALT</small><b>{alt.toLocaleString('en')}</b><small>{done ? 'TOUCHDOWN' : 'FT · DESCENDING'}</small></div>
      </div>
    </div>
  )
}

/* ---------- 10 · The dotted world: it lights up west to east, then the home pin pings ---------- */
type PickWorld = { step: number; lng0: number; lat0: number; cols: number; rows: string[] }
let WORLD: PickWorld | null = null
if (typeof window !== 'undefined') void fetch('/maps/pick/world.json').then((r) => r.json()).then((w) => { WORLD = w }).catch(() => {})
const HOME = { lng: -122.38, lat: 37.62 }
const world = (c: CanvasRenderingContext2D, w: number, h: number, t: number, p: number, done: boolean) => {
  c.fillStyle = '#07090c'; c.fillRect(0, 0, w, h)
  const L0 = -170, L1 = 190, T0 = 74, T1 = -56, k = Math.min((w * 0.92) / (L1 - L0), (h * 0.8) / (T0 - T1)), ox = (w - (L1 - L0) * k) / 2, oy = (h - (T0 - T1) * k) / 2 - h * 0.04
  const X = (lng: number) => ox + (lng - L0) * k, Y = (lat: number) => oy + (T0 - lat) * k
  if (WORLD) {
    const W = WORLD, r = Math.max(0.8, k * W.step * 0.3), front = L0 + (L1 - L0) * p
    W.rows.forEach((hex, row) => { for (let col = 0; col < W.cols; col++) {
      if (!(parseInt(hex[col >> 2], 16) & (8 >> (col & 3)))) continue
      const lng = W.lng0 + (col + 0.5) * W.step, lat = W.lat0 - (row + 0.5) * W.step, lit = done || lng < front, edge = !done && lng < front && front - lng < 12
      c.fillStyle = edge ? '#ff9650' : lit ? '#c4ced9' : '#2e353e'; c.beginPath(); c.arc(X(lng), Y(lat), r, 0, 7); c.fill()
    } })
  }
  const px = X(HOME.lng), py = Y(HOME.lat), u = Math.max(4, k * 1.6)
  c.fillStyle = done ? O : '#f2f4f7'; c.beginPath(); c.arc(px, py, u, 0, 7); c.fill()
  if (done) { const q = (t * 1.2) % 1; c.strokeStyle = `rgba(255,138,60,${1 - q})`; c.lineWidth = 2; c.beginPath(); c.arc(px, py, u * (1.4 + q * 3), 0, 7); c.stroke() }
  c.fillStyle = '#f2f4f7'; c.font = `650 ${Math.round(h * 0.05)}px system-ui, sans-serif`; c.textAlign = 'left'; c.fillText(done ? 'San Francisco · ready' : `Six airports · ${pct(p)}%`, ox, h - h * 0.08)
}
function V10({ p, done }: P) { return <div className={s.full}><Canvas draw={world} p={p} done={done} /></div> }

const ALL: { n: string; d: string; C: (x: P) => React.ReactElement }[] = [
  { n: 'Radar sweep', d: 'The landing loader today: a scope, the sweep, a progress ring.', C: V1 },
  { n: 'Pixel landing', d: 'The map’s own loader: the pixel jet lands on a loop, the step under it.', C: V2 },
  { n: 'Pixel final, live', d: 'The same pixel world, but the jet’s approach is the progress; it touches down at 100 %.', C: V3 },
  { n: 'The fin fills', d: 'The OpenATC fin fills with orange from the bottom as the site loads.', C: V4 },
  { n: 'Runway lights', d: 'The centreline lights up towards the horizon; the approach strobe runs when ready.', C: V5 },
  { n: 'Strip bay', d: 'Flight strips slide into the bay one by one, ticked as they load.', C: V6 },
  { n: 'Split-flap board', d: 'A departures board flips until it reads OPENATC, then CLEARED TO PLAY.', C: V7 },
  { n: 'ATIS', d: 'The airport’s recorded broadcast: a waveform and the words lighting up as they load.', C: V8 },
  { n: 'Altimeter', d: 'An altitude tape winds from 10,000 ft down to touchdown.', C: V9 },
  { n: 'Dotted world', d: 'The airport picker’s world lights up west to east; the home pin pings when ready.', C: V10 },
]

function Tile({ i, open }: { i: number; open: (i: number) => void }) {
  const st = useLoad(i), { C, n, d } = ALL[i]
  return (
    <button type="button" className={s.tile} onClick={() => open(i)}>
      <span className={s.screen}><C {...st} /></span>
      <span className={s.cap}><b>{String(i + 1).padStart(2, '0')} · {n}</b>{d}</span>
    </button>
  )
}
function Big({ i, close }: { i: number; close: () => void }) {
  const st = useLoad(99), { C, n } = ALL[i]
  React.useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [close])
  return <div className={s.big}><div className={s.bigScreen}><C {...st} /></div><button type="button" className={s.close} onClick={close}>{String(i + 1).padStart(2, '0')} · {n} · close ✕</button></div>
}

export function Loaders() {
  const [big, setBig] = React.useState<number | null>(null)
  return (
    <main className={s.page}>
      <header className={s.head}><h1>First-load screens</h1><p>Ten candidates. Each one runs the same fake load on a loop. Click one to see it full screen, then tell me its number.</p></header>
      <div className={s.grid}>{ALL.map((_, i) => <Tile key={i} i={i} open={setBig} />)}</div>
      {big != null && <Big i={big} close={() => setBig(null)} />}
    </main>
  )
}
