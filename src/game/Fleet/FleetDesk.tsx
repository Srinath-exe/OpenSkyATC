'use client'
/* /fleet on a wide screen: the scroll story fills the full height in the centre and the space either side browses the fleet.
   Ten layouts of the two sides (picked with the switcher at the bottom, or ?v=1..10) to choose from; the centre is the same in all. */
import * as React from 'react'
import { Showcase } from '@/game/Showcase/Showcase'
import { logoUrl, paletteOf, planeFor, PLANES, type Catalog, type CatAirline, type CatLivery, type CatModel, type Plane } from '@/game/Showcase/plane'
import s from './FleetDesk.module.css'

type Src = { kind: 'airline'; id: string } | { kind: 'model'; m: number }
type Block = 'airlines' | 'logos' | 'alpha' | 'types' | 'wake' | 'fleet' | 'fleetBig' | 'carriers' | 'spec' | 'palette' | 'next' | 'editorial'
interface Variant { name: string; left: Block[]; right: Block[]; theme?: 'dark' | 'tint'; by?: 'airline' | 'model' }
export const VARIANTS: Variant[] = [
  { name: 'Index', left: ['airlines'], right: ['fleet'] },
  { name: 'Logo wall', left: ['logos'], right: ['fleet', 'spec'] },
  { name: 'By aircraft', left: ['types'], right: ['carriers'], by: 'model' },
  { name: 'Spec sheet', left: ['airlines'], right: ['spec', 'palette'] },
  { name: 'Editorial', left: ['editorial'], right: ['next'] },
  { name: 'Wake classes', left: ['wake'], right: ['carriers'], by: 'model' },
  { name: 'A to Z', left: ['alpha'], right: ['fleetBig'] },
  { name: 'Dark desk', left: ['airlines'], right: ['fleet'], theme: 'dark' },
  { name: 'Livery tint', left: ['airlines'], right: ['fleet', 'palette'], theme: 'tint' },
  { name: 'Gallery', left: ['logos'], right: ['spec', 'next'] },
]
const WAKE_WORD = { S: 'Super', H: 'Heavy', M: 'Medium', L: 'Light' } as const
const codeOf = (m: CatModel) => { const v = m.name.replace(/^(McDonnell Douglas|De Havilland|Bombardier|Embraer|Airbus|Boeing|ATR|Fokker)\s*/i, ''); return (v.match(/^[A-Z]*\d+/)?.[0] ?? v.split(/[\s-]/)[0]).slice(0, 5) }
const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '·'

function Logo({ a, col, h = 26 }: { a: CatAirline | undefined; col?: string; h?: number }) {
  const u = logoUrl(a)
  return u ? <img className={s.logo} src={u} alt="" style={{ height: h }} loading="lazy" /> : <span className={s.mono} style={{ width: h, height: h, background: col ?? '#2f3640', fontSize: h * 0.38 }} aria-hidden>{a?.id === 'HOUSE' ? '✈' : initials(a?.name ?? '')}</span>
}

export function FleetDesk({ cat }: { cat: Catalog }) {
  const [v, setV] = React.useState(() => { const q = Number(new URLSearchParams(location.search).get('v')); return q >= 1 && q <= VARIANTS.length ? q - 1 : 0 })
  const V = VARIANTS[v]
  const A = React.useMemo(() => new Map(cat.airlines.map((a) => [a.id, a])), [cat])
  const byAirline = React.useMemo(() => { const m = new Map<string, CatLivery[]>(); for (const li of cat.liveries) m.set(li.a, [...(m.get(li.a) ?? []), li]); return m }, [cat])
  const byModel = React.useMemo(() => { const m = new Map<number, CatLivery[]>(); for (const li of cat.liveries) m.set(li.m, [...(m.get(li.m) ?? []), li]); return m }, [cat])
  const airlines = React.useMemo(() => cat.airlines.filter((a) => a.id !== 'HOUSE' && (byAirline.get(a.id)?.length ?? 0) > 0), [cat, byAirline])
  const models = React.useMemo(() => cat.models.map((m, i) => ({ m, i, n: byModel.get(i)?.length ?? 0 })).filter((x) => x.n > 0 && x.m.body !== 'other').sort((a, b) => b.n - a.n), [cat, byModel])
  const a380 = Math.max(0, cat.models.findIndex((m) => m.key === 'A380/388'))
  const [src, setSrc] = React.useState<Src>({ kind: 'airline', id: 'UAE' })
  const [cur, setCur] = React.useState(0), [sel, setSel] = React.useState<number | undefined>(undefined)
  React.useEffect(() => { setSrc(V.by === 'model' ? { kind: 'model', m: a380 } : { kind: 'airline', id: 'UAE' }); setCur(0); setSel(undefined) }, [V.by, a380])
  // an airline opens on its hand-made story if it has one, then its biggest aircraft first
  const rank = (li: CatLivery) => (PLANES.some((p) => p.livery === li.id) ? 1000 : 0) + (cat.models[li.m].len ?? 30)
  const list = React.useMemo(() => (src.kind === 'airline' ? [...(byAirline.get(src.id) ?? [])].sort((x, y) => rank(y) - rank(x)) : byModel.get(src.m) ?? []), [src, byAirline, byModel])   // eslint-disable-line react-hooks/exhaustive-deps
  const items: Plane[] = React.useMemo(() => list.map((li) => planeFor(cat, li)), [list, cat])
  const [q, setQ] = React.useState('')
  const P = items[cur] ?? items[0]
  const srcKey = src.kind === 'airline' ? 'a' + src.id : 'm' + src.m
  const pickSrc = (n: Src) => { setSrc(n); setCur(0); setSel(undefined) }
  const pickItem = (i: number) => { setSel(i); }
  const airlineOf = (li: CatLivery) => A.get(li.a)

  const qq = q.trim().toLowerCase()
  const shownAirlines = qq ? airlines.filter((a) => a.name.toLowerCase().includes(qq) || a.icao?.toLowerCase().includes(qq)) : airlines
  const curAirline = src.kind === 'airline' ? A.get(src.id) : list[cur] ? airlineOf(list[cur]) : undefined

  const block = (b: Block) => {
    switch (b) {
      case 'airlines': return (
        <section className={s.block} key={b}>
          <input className={s.search} type="search" placeholder="Find an airline" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find an airline" />
          <ul className={s.list}>{shownAirlines.map((a) => { const on = src.kind === 'airline' && src.id === a.id; return (
            <li key={a.id}><button type="button" className={s.row} aria-pressed={on} onClick={() => pickSrc({ kind: 'airline', id: a.id })}>
              <span className={s.rowLogo}><Logo a={a} col={paletteOf(byAirline.get(a.id)?.[0]?.col ?? []).main} /></span><span className={s.rowName}>{a.name}</span><span className={s.rowN}>{byAirline.get(a.id)?.length}</span>
            </button></li>) })}</ul>
        </section>)
      case 'logos': return (
        <section className={s.block} key={b}>
          <input className={s.search} type="search" placeholder="Find an airline" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Find an airline" />
          <div className={s.wall}>{shownAirlines.filter((a) => a.logo).map((a) => { const on = src.kind === 'airline' && src.id === a.id; return (
            <button key={a.id} type="button" className={s.tile} aria-pressed={on} title={a.name} onClick={() => pickSrc({ kind: 'airline', id: a.id })}><Logo a={a} h={30} /></button>) })}</div>
        </section>)
      case 'alpha': {
        const groups = new Map<string, CatAirline[]>(); for (const a of [...shownAirlines].sort((x, y) => x.name.localeCompare(y.name))) { const k = /[A-Z]/i.test(a.name[0]) ? a.name[0].toUpperCase() : '#'; groups.set(k, [...(groups.get(k) ?? []), a]) }
        return (
          <section className={s.block} key={b}>
            <nav className={s.letters}>{[...groups.keys()].map((k) => <a key={k} href={`#az-${k}`}>{k}</a>)}</nav>
            <div className={s.list}>{[...groups.entries()].map(([k, as]) => (
              <div key={k} id={`az-${k}`}><h3 className={s.letter}>{k}</h3>{as.map((a) => <button key={a.id} type="button" className={s.azRow} aria-pressed={src.kind === 'airline' && src.id === a.id} onClick={() => pickSrc({ kind: 'airline', id: a.id })}>{a.name}</button>)}</div>))}</div>
          </section>) }
      case 'types': return (
        <section className={s.block} key={b}>
          <h2 className={s.h}>Aircraft</h2>
          <div className={s.types}>{models.map(({ m, i, n }) => { const on = src.kind === 'model' && src.m === i; return (
            <button key={i} type="button" className={s.type} aria-pressed={on} onClick={() => pickSrc({ kind: 'model', m: i })}><b className={s.slab}>{codeOf(m)}</b><span>{m.name}</span><i>{n}</i></button>) })}</div>
        </section>)
      case 'wake': return (
        <section className={s.block} key={b}>
          {(['S', 'H', 'M', 'L'] as const).map((w) => { const ms = models.filter((x) => x.m.wake === w); if (!ms.length) return null; return (
            <div key={w} className={s.lane}><h3 className={s.laneH}>{WAKE_WORD[w]}<span>{ms.length}</span></h3>
              <div className={s.chips}>{ms.map(({ m, i }) => <button key={i} type="button" className={s.chip} aria-pressed={src.kind === 'model' && src.m === i} onClick={() => pickSrc({ kind: 'model', m: i })}>{codeOf(m)}<small>{m.name.replace(/^(Airbus|Boeing|Embraer|Bombardier)\s*/, '')}</small></button>)}</div></div>) })}
        </section>)
      case 'fleet': case 'fleetBig': return (
        <section className={s.block} key={b}>
          <h2 className={s.h}>{src.kind === 'airline' ? `${curAirline?.name ?? ''} fleet` : cat.models[src.m]?.name}<span>{list.length}</span></h2>
          <ul className={b === 'fleetBig' ? s.bigList : s.list}>{list.map((li, i) => { const pl = items[i], m = cat.models[li.m], on = i === cur; return (
            <li key={li.id + li.m}><button type="button" className={b === 'fleetBig' ? s.bigRow : s.fRow} aria-pressed={on} onClick={() => pickItem(i)}>
              {b === 'fleetBig' && <span className={s.num}>{String(i + 1).padStart(2, '0')}</span>}
              <span className={s.sw} style={{ background: pl.c.main }}><i style={{ background: pl.c.paper }} /></span>
              <span className={s.fText}><b className={b === 'fleetBig' ? s.slab : undefined}>{codeOf(m)}</b><span>{src.kind === 'airline' ? m.name : airlineOf(li)?.name ?? li.label}</span></span>
            </button></li>) })}</ul>
        </section>)
      case 'carriers': return (
        <section className={s.block} key={b}>
          <h2 className={s.h}>Flown in the colours of<span>{list.length}</span></h2>
          <div className={s.wall}>{list.map((li, i) => { const a = airlineOf(li), on = i === cur; return (
            <button key={li.id + li.m} type="button" className={s.tile} aria-pressed={on} title={a?.name ?? li.label} onClick={() => pickItem(i)}><Logo a={a} col={items[i]?.c.main} h={28} />{!logoUrl(a) && <small>{a?.name ?? li.label}</small>}</button>) })}</div>
        </section>)
      case 'spec': return P && (
        <section className={s.block} key={b}>
          <p className={s.kick}>{P.maker} · {P.variant}</p>
          <h2 className={`${s.specTitle} ${s.slab}`} style={{ color: P.c.main }}>{P.code}</h2>
          <p className={s.para}>{P.para}</p>
          <dl className={s.specs}>{[...P.specA.slice(1), ...P.specB].map(([v2, l]) => <div key={l}><dt>{l}</dt><dd>{v2}</dd></div>)}</dl>
        </section>)
      case 'palette': return P && (
        <section className={s.block} key={b}>
          <h2 className={s.h}>Colours from the paint</h2>
          <div className={s.pal}>{([['Card', P.c.paper], ['Poster', P.c.main], ['Accent', P.c.barAccent], ['Studio', P.c.studio[1]]] as [string, string][]).map(([l, c]) => <div key={l}><i style={{ background: c }} /><b>{l}</b><span>{c}</span></div>)}</div>
        </section>)
      case 'next': return (
        <section className={s.block} key={b}>
          <h2 className={s.h}>Up next</h2>
          <div className={s.next}>{[1, 2, 3, 4].map((d) => { const i = (cur + d) % Math.max(1, items.length), pl = items[i]; if (!pl || items.length < 2) return null; return (
            <button key={d} type="button" className={s.nextCard} style={{ background: pl.c.paper }} onClick={() => pickItem(i)}>
              <b className={s.slab} style={{ color: pl.c.main }}>{pl.code}</b><span style={{ background: pl.c.main }}>{src.kind === 'airline' ? pl.variant : pl.airline}</span></button>) })}</div>
        </section>)
      case 'editorial': { const a = curAirline; return (
        <section className={`${s.block} ${s.edit}`} key={b}>
          <div className={s.editLogo}><Logo a={a} col={P?.c.main} h={72} /></div>
          <h2 className={`${s.editName} ${s.slab}`}>{a?.name}</h2>
          <p className={s.para}>{list.length} {list.length === 1 ? 'livery' : 'liveries'} in the game{a?.icao ? `, callsign prefix ${a.icao}` : ''}. Scroll the poster in the middle; it loops for ever.</p>
          <div className={s.editNav}>
            <button type="button" onClick={() => { const k = airlines.findIndex((x) => x.id === a?.id); pickSrc({ kind: 'airline', id: airlines[(k - 1 + airlines.length) % airlines.length].id }) }}>← Previous airline</button>
            <button type="button" onClick={() => { const k = airlines.findIndex((x) => x.id === a?.id); pickSrc({ kind: 'airline', id: airlines[(k + 1) % airlines.length].id }) }}>Next airline →</button>
          </div>
        </section>) }
    }
  }

  const tint = V.theme === 'tint' && P ? { background: P.c.paper, color: '#141414' } : undefined
  return (
    <div className={`${s.desk} ${V.theme === 'dark' ? s.dark : ''}`} data-testid="fleet-desk">
      <aside className={s.side} style={tint}>
        <a className={s.brand} href="/start">OpenATC <b>Fleet</b></a>
        {V.left.map(block)}
      </aside>
      <main className={s.center}>
        {items.length > 0 && <Showcase key={srcKey} items={items} start={0} embed select={sel} onIndex={(i) => { setCur(i); setSel(i) }} />}
      </main>
      <aside className={s.side} style={tint}>{V.right.map(block)}</aside>
      <div className={s.switcher} role="group" aria-label="Layout">
        <button type="button" onClick={() => setV((v + VARIANTS.length - 1) % VARIANTS.length)} aria-label="Previous layout">‹</button>
        <span><b>{v + 1}</b>/{VARIANTS.length} · {V.name}</span>
        <button type="button" onClick={() => setV((v + 1) % VARIANTS.length)} aria-label="Next layout">›</button>
      </div>
    </div>
  )
}
