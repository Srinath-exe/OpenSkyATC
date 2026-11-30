'use client'
/* /fleet on a wide screen: airlines picked from chips along the top, that airline's fleet below them, and the scroll story
   card under both, about 80% of the screen high on a plain background. Several layouts of the same parts (switcher at the
   bottom left, or ?v=1..6), and a Web / Phone / Both switch (top right, or ?device=) that shows the phone page beside it. */
import * as React from 'react'
import { Showcase } from '@/game/Showcase/Showcase'
import { logoUrl, planeFor, PLANES, type Catalog, type CatAirline, type CatLivery, type Plane } from '@/game/Showcase/plane'
import { useAircraftThumb } from '@/components/atc/aircraftThumb'
import s from './FleetStudio.module.css'

type Shape = 'stack' | 'strip' | 'split' | 'rail'
type Theme = 'light' | 'dark' | 'wash'
interface Variant { name: string; shape: Shape; theme: Theme }
// 4 (Showroom) is the chosen one and the default; the others stay reachable with ?v= for comparison
const VARIANTS: Variant[] = [
  { name: 'Chips', shape: 'stack', theme: 'light' },
  { name: 'Filmstrip', shape: 'strip', theme: 'light' },
  { name: 'Split', shape: 'split', theme: 'light' },
  { name: 'Showroom', shape: 'stack', theme: 'dark' },
  { name: 'Livery wash', shape: 'strip', theme: 'wash' },
  { name: 'Logo rail', shape: 'rail', theme: 'light' },
]
type Body = 'all' | 'wide' | 'narrow' | 'regional' | 'cargo'
const BODIES: [Body, string][] = [['all', 'All'], ['wide', 'Wide-body'], ['narrow', 'Narrow-body'], ['regional', 'Regional'], ['cargo', 'Cargo']]
type Device = 'web' | 'phone' | 'both'
const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '·'

function Logo({ a, h = 22 }: { a: CatAirline | undefined; h?: number }) {
  const u = logoUrl(a)
  return u ? <img className={s.logo} src={u} alt="" style={{ height: h }} loading="lazy" /> : <span className={s.mono} style={{ width: h, height: h, fontSize: h * 0.4 }} aria-hidden>{initials(a?.name ?? '')}</span>
}
// a vertical wheel scrolls a chip row sideways
const sideways = (e: React.WheelEvent<HTMLElement>) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY }

// the fleet card's picture: the game's own model of the type in the airline's livery (the flight cards' side view), cropped to the tail and wing
function Pic({ type, icao, col }: { type: string | null; icao: string | null; col: string }) {
  const u = useAircraftThumb(type ?? '', icao ? `${icao}1` : '')
  return <span className={s.pic} style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${col} 55%, #0d0d0f), #0d0d0f 80%)` }}>{type && icao && u ? <img src={u} alt="" /> : null}</span>
}

function Phone() {
  const [k, setK] = React.useState(1)
  React.useEffect(() => { const f = () => setK(Math.min(1, (window.innerHeight - 96) / 860)); f(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f) }, [])
  return (
    <div className={s.phoneBox} style={{ width: 410 * k, height: 860 * k }}>
      <div className={s.phone} style={{ transform: `scale(${k})` }}>
        <iframe className={s.screen} src="/fleet?in=phone" title="Fleet on a phone" />
      </div>
    </div>
  )
}

export function FleetStudio({ cat, phone = false }: { cat: Catalog; phone?: boolean }) {
  const qs = React.useMemo(() => new URLSearchParams(location.search), [])
  const [v] = React.useState(() => { const q = Number(qs.get('v')); return q >= 1 && q <= VARIANTS.length ? q - 1 : 3 })
  const [device, setDevice] = React.useState<Device>(() => (['web', 'phone', 'both'].includes(qs.get('device') ?? '') ? qs.get('device') as Device : 'web'))
  React.useEffect(() => { if (phone) return; const u = new URL(location.href); if (v !== 3) u.searchParams.set('v', String(v + 1)); if (device === 'web') u.searchParams.delete('device'); else u.searchParams.set('device', device); history.replaceState(history.state, '', u) }, [v, device, phone])
  const V = VARIANTS[v]
  const [body, setBody] = React.useState<Body>('all'), [q, setQ] = React.useState('')
  const fits = React.useCallback((li: CatLivery) => { const m = cat.models[li.m], cargo = li.cargo || m.cargo; return body === 'all' ? true : body === 'cargo' ? cargo : m.body === body && !cargo }, [cat, body])
  const byAirline = React.useMemo(() => { const m = new Map<string, CatLivery[]>(); for (const li of cat.liveries) if (fits(li)) m.set(li.a, [...(m.get(li.a) ?? []), li]); return m }, [cat, fits])
  const qq = q.trim().toLowerCase()
  const airlines = React.useMemo(() => cat.airlines.filter((a) => a.id !== 'HOUSE' && (byAirline.get(a.id)?.length ?? 0) > 0 && (!qq || a.name.toLowerCase().includes(qq) || a.icao?.toLowerCase().includes(qq)))
    .sort((x, y) => (byAirline.get(y.id)!.length - byAirline.get(x.id)!.length) || x.name.localeCompare(y.name)), [cat, byAirline, qq])
  const [aid, setAid] = React.useState('UAE')
  const id = byAirline.has(aid) ? aid : airlines[0]?.id ?? aid
  const A = cat.airlines.find((a) => a.id === id)
  // an airline opens on its hand-made story if it has one, then its biggest aircraft first
  const rank = (li: CatLivery) => (PLANES.some((p) => p.livery === li.id) ? 1000 : 0) + (cat.models[li.m].len ?? 30)
  const list = React.useMemo(() => [...(byAirline.get(id) ?? [])].sort((x, y) => rank(y) - rank(x)), [byAirline, id])   // eslint-disable-line react-hooks/exhaustive-deps
  const items: Plane[] = React.useMemo(() => list.map((li) => planeFor(cat, li)), [list, cat])
  const [cur, setCur] = React.useState(0), [sel, setSel] = React.useState<number | undefined>(undefined)
  const pickAirline = (n: string) => { setAid(n); setCur(0); setSel(undefined) }
  const P = items[cur] ?? items[0]
  const chipRow = React.useRef<HTMLDivElement>(null)
  // the chosen airline's chip stays in the middle of the row (again once the logos have loaded and the chips have their widths)
  React.useEffect(() => { const go = (b: ScrollBehavior) => { const r = chipRow.current, c = r?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (r && c) r.scrollTo({ left: c.offsetLeft - r.offsetLeft - r.clientWidth / 2 + c.offsetWidth / 2, behavior: b }) }; go('smooth'); const t = setTimeout(() => go('smooth'), 900); return () => clearTimeout(t) }, [id, V.shape, airlines.length])
  const wash = V.theme === 'wash' && P ? { background: `color-mix(in srgb, ${P.c.paper} 30%, #fbfaf8)` } : undefined

  const filters = (
    <div className={s.filters}>
      <div className={s.seg} role="group" aria-label="Body">{BODIES.map(([k, w]) => <button key={k} type="button" aria-pressed={body === k} onClick={() => { setBody(k); setCur(0); setSel(undefined) }}>{w}</button>)}</div>
      <input className={s.search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search airlines" aria-label="Search airlines" />
    </div>
  )
  const airlineChips = (
    <div ref={chipRow} className={s.chips} onWheel={sideways} role="listbox" aria-label="Airlines" data-own-scroll>
      {airlines.map((a) => (
        <button key={a.id} type="button" className={s.chip} aria-pressed={a.id === id} onClick={() => pickAirline(a.id)} title={a.name}>
          <Logo a={a} /><span>{a.name}</span><em>{byAirline.get(a.id)!.length}</em>
        </button>
      ))}
      {!airlines.length && <span className={s.none}>No airline matches.</span>}
    </div>
  )
  const fleetChips = (big: boolean) => (
    <div className={big ? s.strip : s.fleet} onWheel={sideways} role="listbox" aria-label={`${A?.name ?? ''} fleet`} data-own-scroll>
      {items.map((pl, i) => (
        <button key={pl.livery + pl.model + i} type="button" className={big ? s.tile : s.fchip} aria-pressed={i === cur} onClick={() => setSel(i)} style={i === cur ? { borderColor: pl.c.main } : undefined}>
          {big ? <Pic type={cat.models[list[i].m].type} icao={A?.icao ?? null} col={pl.c.main} /> : <span className={s.sw} style={{ background: pl.c.main }}><i style={{ background: pl.c.paper }} /></span>}
          <b>{pl.code}</b><span>{pl.variant}</span>
        </button>
      ))}
    </div>
  )
  const card = (
    <div className={s.cardArea}>
      <div className={s.card} style={P ? { boxShadow: V.theme === 'dark' ? `0 40px 120px -20px color-mix(in srgb, ${P.c.main} 55%, transparent)` : undefined } : undefined}>
        {items.length > 0 && <Showcase key={id + body} items={items} start={0} embed spill={V.shape === 'split' ? 0.1 : undefined} select={sel} onIndex={(i) => { setCur(i); setSel(i) }} />}
      </div>
    </div>
  )
  const top = (
    <header className={s.top}>
      <a className={s.home} href="/start">OpenATC</a><h1 className={s.h1}>Fleet</h1>
      {filters}
    </header>
  )

  if (phone) return (
    <div className={`${s.root} ${s.dark} ${s.phoneUI}`} data-testid="fleet-studio">
      <main className={s.web}>
        <header className={s.top}><a className={s.home} href="/start">OpenATC</a><h1 className={s.h1}>Fleet</h1><input className={s.search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search airlines" aria-label="Search airlines" /></header>
        <div className={s.seg} role="group" aria-label="Body" data-own-scroll>{BODIES.map(([k, w]) => <button key={k} type="button" aria-pressed={body === k} onClick={() => { setBody(k); setCur(0); setSel(undefined) }}>{w}</button>)}</div>
        {airlineChips}{card}{fleetChips(true)}
      </main>
    </div>
  )
  let web: React.ReactNode
  if (V.shape === 'stack') web = <>{top}{airlineChips}{fleetChips(V.theme === 'dark')}{card}</>
  else if (V.shape === 'strip') web = <>{top}{airlineChips}{card}{fleetChips(true)}</>
  else if (V.shape === 'split') web = <>{top}{airlineChips}
    <div className={s.split}>
      {card}
      <aside className={s.info}>
        <div className={s.infoHead}><Logo a={A} h={44} /><div><h2>{A?.name}</h2><p>{items.length} {items.length === 1 ? 'aircraft' : 'aircraft types'}</p></div></div>
        {P && <p className={s.para}>{P.para}</p>}
        {P && <dl className={s.specs}>{[...P.specA.slice(1), ...P.specB.slice(0, 2)].map(([b, l]) => <div key={l}><dt>{l}</dt><dd>{b}</dd></div>)}</dl>}
        <ul className={s.rows}>{items.map((pl, i) => (
          <li key={pl.livery + pl.model + i}><button type="button" aria-pressed={i === cur} onClick={() => setSel(i)}>
            <span className={s.sw} style={{ background: pl.c.main }}><i style={{ background: pl.c.paper }} /></span><b>{pl.code}</b><span>{pl.maker.charAt(0) + pl.maker.slice(1).toLowerCase()} {pl.variant}</span><em>{pl.year}</em>
          </button></li>
        ))}</ul>
      </aside>
    </div></>
  else web = <div className={s.railWrap}>
    <nav className={s.rail} aria-label="Airlines">{airlines.map((a) => <button key={a.id} type="button" aria-pressed={a.id === id} onClick={() => pickAirline(a.id)} title={a.name}><Logo a={a} h={26} /></button>)}</nav>
    <div className={s.railMain}>{top}<div className={s.railTitle}><h2>{A?.name}</h2>{fleetChips(false)}</div>{card}</div>
  </div>

  return (
    <div className={`${s.root} ${s[V.theme]} ${s['d' + device]}`} style={wash} data-testid="fleet-studio">
      {device !== 'phone' && <main className={s.web}>{web}</main>}
      {device !== 'web' && <section className={s.phonePane}><Phone /></section>}
      <div className={s.device} role="group" aria-label="Preview">{(['web', 'phone', 'both'] as Device[]).map((d) => <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}>{d === 'web' ? 'Web' : d === 'phone' ? 'Phone' : 'Both'}</button>)}</div>
    </div>
  )
}
