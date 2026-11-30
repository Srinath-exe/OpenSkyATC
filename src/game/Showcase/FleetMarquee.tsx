'use client'
/* Under the plane card on /aircraft: the fleet going by. Three staggered rows of airline logos drift left, and a row of
   the flight cards' side views (the game's own model of each type in the airline's livery) drifts right. They never
   stop; scrolling the page pushes them faster (up: backwards), then they ease back to their own pace. */
import * as React from 'react'
import { useAircraftThumb } from '@/components/atc/aircraftThumb'
import { hasLivery, loadFleetIndex } from '@/components/atc/WorldMap/fleet'
import { logoUrl, type Catalog } from './plane'
import s from './FleetMarquee.module.css'

const LOGOS_PER_ROW = 22, PLANES_N = 20
const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

/** The flight cards' side view of `type` in the airline's livery; mounted only once the strip is near (it renders 3D). */
function PlanePic({ type, icao }: { type: string; icao: string }) {
  const u = useAircraftThumb(type, `${icao}1`)
  return u ? <img src={u} alt="" /> : <i />
}

function PlaneTile({ type, icao, airline, model, go }: { type: string; icao: string; airline: string; model: string; go: boolean }) {
  return (
    <figure className={s.plane}>
      <span className={s.planePic}>{go ? <PlanePic type={type} icao={icao} /> : <i />}</span>
      <figcaption><b>{airline}</b>{model}</figcaption>
    </figure>
  )
}

/** One endless row: its content twice, moved by `x` (wrapped to one copy's width). */
function useRow(speed: number, kick: React.MutableRefObject<number>, ready: unknown) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = ref.current; if (!el) return
    let still = false; try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { /* */ }
    let x = Math.random() * 400, last = 0, raf = 0
    const step = (t: number) => {
      raf = requestAnimationFrame(step)
      const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t
      const half = el.scrollWidth / 2; if (!half) return
      x += (still ? 0 : speed + kick.current * Math.sign(speed)) * dt
      x = ((x % half) + half) % half
      el.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`
    }
    raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf)
  }, [speed, kick, ready])
  return ref
}

export function FleetMarquee({ cat, scroller }: { cat: Catalog | null; scroller: React.RefObject<HTMLElement | null> }) {
  const box = React.useRef<HTMLElement>(null)
  const [go, setGo] = React.useState(false)   // the side views are drawn only once the strip is near
  // the page's scroll speed, eased: added to every row's own speed
  const kick = React.useRef(0)
  React.useEffect(() => {
    const sc = scroller.current; if (!sc) return
    let lastY = sc.scrollTop, lastT = performance.now(), raf = 0
    const onScroll = () => { const t = performance.now(), dy = sc.scrollTop - lastY, dt = Math.max(8, t - lastT); lastY = sc.scrollTop; lastT = t; kick.current = Math.max(-900, Math.min(900, kick.current * 0.6 + (dy / dt) * 1000 * 0.9)) }
    const ease = () => { raf = requestAnimationFrame(ease); kick.current *= 0.94; if (Math.abs(kick.current) < 0.5) kick.current = 0 }
    sc.addEventListener('scroll', onScroll, { passive: true }); raf = requestAnimationFrame(ease)
    return () => { sc.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [scroller])
  React.useEffect(() => {
    const el = box.current; if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setGo(true); io.disconnect() } }, { root: scroller.current, rootMargin: '600px 0px' })
    io.observe(el); return () => io.disconnect()
  }, [scroller, cat])

  // the side views only for aircraft the game can paint in their own airline's colours
  const [fleet, setFleet] = React.useState(false)
  React.useEffect(() => { void loadFleetIndex().then((j) => setFleet(!!j)) }, [])
  const { rows, planes } = React.useMemo(() => {
    if (!cat) return { rows: [] as { icao: string; name: string; url: string }[][], planes: [] as { type: string; icao: string; airline: string; model: string }[] }
    const withLogo = shuffle(cat.airlines.filter((a) => a.logo && a.icao && a.id !== 'HOUSE')).map((a) => ({ icao: a.icao!, name: a.name, url: logoUrl(a)! }))
    const rows = [0, 1, 2].map((r) => withLogo.slice(r * LOGOS_PER_ROW, (r + 1) * LOGOS_PER_ROW))
    const A = new Map(cat.airlines.map((a) => [a.id, a]))
    const seen = new Set<string>(), planes: { type: string; icao: string; airline: string; model: string }[] = []
    for (const li of shuffle(cat.liveries)) {
      const m = cat.models[li.m], a = A.get(li.a)
      if (!fleet || !m?.type || !a?.icao || !a.logo || li.cargo || m.cargo || (m.body !== 'wide' && m.body !== 'narrow') || !hasLivery(m.type, a.icao)) continue
      if (seen.has(a.icao) || seen.has(m.type + a.icao)) continue
      seen.add(a.icao); seen.add(m.type + a.icao)
      const model = /^A\d{3}/.test(m.name) ? `Airbus ${m.name}` : /^B?7\d7/.test(m.name) ? `Boeing ${m.name.replace(/^B/, '')}` : m.name
      planes.push({ type: m.type, icao: a.icao, airline: a.name, model })
      if (planes.length >= PLANES_N) break
    }
    return { rows, planes }
  }, [cat, fleet])

  const r0 = useRow(38, kick, cat), r1 = useRow(52, kick, cat), r2 = useRow(30, kick, cat), rp = useRow(-46, kick, cat)
  if (!cat) return null
  return (
    <section ref={box} className={s.wrap} aria-label="Airlines and aircraft in the game">
      {rows.map((row, i) => (
        <div key={i} className={s.lane} style={{ ['--stagger' as string]: `${i * 41}px` }}>
          <div ref={[r0, r1, r2][i]} className={s.track}>
            {[...row, ...row].map((a, k) => <span key={`${a.icao}-${k}`} className={s.logo} title={a.name}><img src={a.url} alt={k < row.length ? a.name : ''} loading="lazy" /></span>)}
          </div>
        </div>
      ))}
      <div className={`${s.lane} ${s.planeLane}`}>
        <div ref={rp} className={s.track}>
          {[...planes, ...planes].map((p, k) => <PlaneTile key={`${p.type}${p.icao}-${k}`} {...p} go={go} />)}
        </div>
      </div>
    </section>
  )
}
