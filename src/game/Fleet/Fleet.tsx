'use client'
/* /fleet: every aircraft and livery of the game's textured fleet. Browse by airline (with its logo) or by aircraft,
   filter by body and wake class, search; a livery opens as its scroll story (Showcase), with the rest of the group as tabs.
   Back (button, Esc, the browser's or the phone's back) returns to the same place in the grid. */
import * as React from 'react'
import { Showcase } from '@/game/Showcase/Showcase'
import { FleetStudio } from './FleetStudio'
import { logoUrl, paletteOf, planeFor, PLANES, type Catalog, type CatAirline, type CatLivery, type CatModel, type Plane } from '@/game/Showcase/plane'
import s from './Fleet.module.css'

type Mode = 'airlines' | 'aircraft'
type Body = 'all' | 'wide' | 'narrow' | 'regional' | 'cargo'
type Wake = 'all' | 'S' | 'H' | 'M' | 'L'
interface View { mode: Mode; group: string | null; story: { group: string; livery: string; m: number } | null }

const BODIES: [Body, string][] = [['all', 'All'], ['wide', 'Wide-body'], ['narrow', 'Narrow-body'], ['regional', 'Regional'], ['cargo', 'Cargo']]
const WAKES: [Wake, string][] = [['all', 'Any wake'], ['S', 'Super'], ['H', 'Heavy'], ['M', 'Medium'], ['L', 'Light']]
const WAKE_WORD = { S: 'Super', H: 'Heavy', M: 'Medium', L: 'Light' } as const
const BODY_WORD = { wide: 'Wide-body', narrow: 'Narrow-body', regional: 'Regional', other: 'Light' } as const
const codeOf = (m: CatModel) => { const v = m.name.replace(/^(McDonnell Douglas|De Havilland|Bombardier|Embraer|Airbus|Boeing|ATR|Fokker)\s*/i, ''); return (v.match(/^[A-Z]*\d+/)?.[0] ?? v.split(/[\s-]/)[0]).slice(0, 5) }
const initials = (n: string) => n.split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '·'
const plural = (n: number, w: string) => `${n.toLocaleString('en')} ${w}${n === 1 ? '' : 's'}`

function Badge({ a, col, size = 44 }: { a: CatAirline | undefined; col?: string; size?: number }) {
  const u = logoUrl(a)
  return u
    ? <span className={s.logo} style={{ height: size }}><img src={u} alt="" loading="lazy" /></span>
    : <span className={s.mono} style={{ width: size, height: size, background: col ?? '#2f3640', fontSize: size * 0.36 }} aria-hidden>{a?.id === 'HOUSE' ? '✈' : initials(a?.name ?? '')}</span>
}

export function Fleet() {
  const [cat, setCat] = React.useState<Catalog | null>(null), [err, setErr] = React.useState('')
  const [view, setView] = React.useState<View>({ mode: 'airlines', group: null, story: null })
  const [q, setQ] = React.useState(''), [body, setBody] = React.useState<Body>('all'), [wake, setWake] = React.useState<Wake>('all')
  const [closing, setClosing] = React.useState(false)
  // wide screens: the desk (story in the middle, browsing either side); phones: the grid and a full-screen story
  const WIDE = '(min-width: 1000px) and (min-aspect-ratio: 5/4)'
  const [wide, setWide] = React.useState(() => window.matchMedia(WIDE).matches)
  React.useEffect(() => { const mq = window.matchMedia(WIDE); const f = () => setWide(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f) }, [])
  const grid = React.useMemo(() => new URLSearchParams(location.search).has('grid'), [])
  const page = React.useRef<HTMLDivElement>(null), saved = React.useRef<Record<string, number>>({})

  React.useEffect(() => { fetch('/fleet/catalog.json').then((r) => r.json()).then(setCat).catch((e) => setErr(String(e))) }, [])
  // the browser's back walks the same steps: story → group → list
  React.useEffect(() => {
    const st = history.state?.fleet as View | undefined
    if (st) setView(st); else history.replaceState({ ...history.state, fleet: view }, '')
    const pop = (e: PopStateEvent) => { const v = (e.state?.fleet as View | undefined) ?? { mode: 'airlines', group: null, story: null }; setView((cur) => { if (cur.story && !v.story) { setClosing(true); setTimeout(() => { setClosing(false); setView(v) }, 260); return cur } return v }) }
    window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop)
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const go = (v: View) => { const key = `${view.mode}|${view.group ?? ''}`; if (page.current) saved.current[key] = page.current.scrollTop; history.pushState({ ...history.state, fleet: v }, ''); setView(v) }
  const back = () => history.back()
  // keep each list's scroll place
  React.useLayoutEffect(() => { if (!page.current || view.story) return; page.current.scrollTop = saved.current[`${view.mode}|${view.group ?? ''}`] ?? 0 }, [view.mode, view.group, view.story])

  const A = React.useMemo(() => new Map((cat?.airlines ?? []).map((a) => [a.id, a])), [cat])
  const match = React.useCallback((li: CatLivery) => {
    if (!cat) return false
    const m = cat.models[li.m], cargo = li.cargo || m.cargo
    if (body === 'cargo' ? !cargo : body !== 'all' && (m.body !== body || cargo)) return false
    if (wake !== 'all' && m.wake !== wake) return false
    const k = q.trim().toLowerCase(); if (!k) return true
    const a = A.get(li.a)
    return [a?.name, a?.icao, li.label, m.name, codeOf(m), m.type].some((x) => x?.toLowerCase().includes(k))
  }, [cat, A, q, body, wake])
  const list = React.useMemo(() => (cat ? cat.liveries.filter(match) : []), [cat, match])

  // groups: by airline or by aircraft model
  const groups = React.useMemo(() => {
    if (!cat) return []
    const by = new Map<string, CatLivery[]>()
    for (const li of list) { const k = view.mode === 'airlines' ? li.a : String(li.m); by.set(k, [...(by.get(k) ?? []), li]) }
    return [...by.entries()].map(([k, ls]) => ({ k, ls })).sort((x, y) => (x.k === 'HOUSE' ? 1 : y.k === 'HOUSE' ? -1 : y.ls.length - x.ls.length || x.k.localeCompare(y.k)))
  }, [cat, list, view.mode])
  const group = view.group ? groups.find((g) => g.k === view.group) ?? null : null

  // the story: the group's liveries as tabs, opened at the chosen one
  const story = React.useMemo(() => {
    if (!cat || !view.story) return null
    const ls = cat.liveries.filter((li) => (view.mode === 'airlines' ? li.a : String(li.m)) === view.story!.group && (match(li) || (li.id === view.story!.livery && li.m === view.story!.m)))
    const items: Plane[] = ls.map((li) => { const p = planeFor(cat, li); return view.mode === 'airlines' ? { ...p, tab: p.code, airline: cat.models[li.m].name.replace(/^(Airbus|Boeing|Embraer|Bombardier)\s*/, '') } : { ...p, tab: '', airline: A.get(li.a)?.name ?? li.label } })
    const start = Math.max(0, ls.findIndex((li) => li.id === view.story!.livery && li.m === view.story!.m))
    return { items, start }
  }, [cat, view, match, A])

  if (err) return <div className={s.page}><p className={s.empty}>The fleet could not load: {err}</p></div>
  // phones and wide screens both get the studio (airline chips, the card, the fleet); ?grid=1 keeps the old phone grid for comparison
  if (cat && !grid) return <><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Archivo+Black&family=Playfair+Display:wght@400;500&display=swap" /><FleetStudio cat={cat} phone={!wide} /></>
  const total = cat ? { l: cat.liveries.length, a: cat.airlines.filter((a) => a.id !== 'HOUSE').length, m: cat.models.length } : null
  const open = (li: CatLivery) => go({ ...view, group: view.mode === 'airlines' ? li.a : String(li.m), story: { group: view.mode === 'airlines' ? li.a : String(li.m), livery: li.id, m: li.m } })

  return (
    <div ref={page} className={`${s.page} ${s.sans}`} data-testid="fleet">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Archivo+Black&family=Playfair+Display:wght@400;500&display=swap" />
      <header className={s.head}>
        <div className={s.titleRow}>
          {group ? <button type="button" className={s.backBtn} onClick={back} data-testid="fleet-back"><span aria-hidden>←</span> {view.mode === 'airlines' ? 'All airlines' : 'All aircraft'}</button> : <a className={s.home} href="/start">OpenATC</a>}
        </div>
        {!group && <>
          <h1 className={s.h1}>Fleet</h1>
          <p className={s.lead}>{total ? `${plural(total.l, 'livery').replace('liverys', 'liveries')} on ${plural(total.m, 'aircraft model')}, from ${plural(total.a, 'airline')}. Pick one and scroll.` : 'Loading the fleet…'}</p>
        </>}
        {group && cat && (view.mode === 'airlines'
          ? <div className={s.groupHead}><Badge a={A.get(group.k)} col={paletteOf(group.ls[0]?.col ?? []).main} size={64} /><div><h1 className={s.h2}>{A.get(group.k)?.name ?? group.k}</h1><p className={s.lead}>{plural(group.ls.length, 'livery').replace('liverys', 'liveries')}{A.get(group.k)?.icao ? ` · ${A.get(group.k)!.icao}` : ''}</p></div></div>
          : <div className={s.groupHead}><span className={`${s.bigCode} ${s.slab}`}>{codeOf(cat.models[+group.k])}</span><div><h1 className={s.h2}>{cat.models[+group.k].name}</h1><p className={s.lead}>{BODY_WORD[cat.models[+group.k].body]} · {WAKE_WORD[cat.models[+group.k].wake]} · {plural(group.ls.length, 'livery').replace('liverys', 'liveries')}</p></div></div>)}
        <div className={s.controls}>
          {!group && <div className={s.seg} role="tablist" aria-label="Browse by">
            {(['airlines', 'aircraft'] as Mode[]).map((m) => <button key={m} type="button" role="tab" aria-selected={view.mode === m} className={s.segBtn} onClick={() => { if (view.mode !== m) { history.replaceState({ ...history.state, fleet: { mode: m, group: null, story: null } }, ''); setView({ mode: m, group: null, story: null }) } }} data-testid={`fleet-mode-${m}`}>{m === 'airlines' ? 'Airlines' : 'Aircraft'}</button>)}
          </div>}
          <input className={s.search} type="search" placeholder={group ? 'Filter' : view.mode === 'airlines' ? 'Find an airline or aircraft' : 'Find an aircraft or airline'} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the fleet" data-testid="fleet-search" />
        </div>
        <div className={s.chips}>
          {BODIES.map(([k, l]) => <button key={k} type="button" className={s.chip} aria-pressed={body === k} onClick={() => setBody(k)}>{l}</button>)}
          <span className={s.sep} aria-hidden />
          {WAKES.map(([k, l]) => <button key={k} type="button" className={s.chip} aria-pressed={wake === k} onClick={() => setWake(k)}>{l}</button>)}
        </div>
      </header>

      <main className={s.main}>
        {!cat && <div className={s.grid}>{Array.from({ length: 12 }, (_, i) => <div key={i} className={`${s.card} ${s.skel}`} />)}</div>}
        {cat && !group && (groups.length === 0 ? <p className={s.empty}>Nothing matches. Clear the search or a filter.</p> : (
          <div className={s.grid} data-testid="fleet-groups">
            {groups.map((g) => {
              if (view.mode === 'airlines') {
                const a = A.get(g.k), pal = paletteOf(g.ls[0]?.col ?? []), codes = [...new Set(g.ls.map((li) => codeOf(cat.models[li.m])))]
                return (
                  <button key={g.k} type="button" className={s.card} onClick={() => go({ ...view, group: g.k, story: null })} data-testid={`fleet-airline-${g.k}`}>
                    <span className={s.stripe} style={{ background: pal.main }} />
                    <span className={s.cardTop}><Badge a={a} col={pal.main} /></span>
                    <span className={s.cardName}>{a?.name ?? g.k}</span>
                    <span className={s.cardMeta}>{plural(g.ls.length, 'livery').replace('liverys', 'liveries')} · {codes.slice(0, 4).join(' · ')}{codes.length > 4 ? ` +${codes.length - 4}` : ''}</span>
                  </button>
                )
              }
              const m = cat.models[+g.k], logos = [...new Set(g.ls.map((li) => li.a))].map((id) => A.get(id)).filter((a) => a?.logo).slice(0, 4)
              return (
                <button key={g.k} type="button" className={s.card} onClick={() => go({ ...view, group: g.k, story: null })} data-testid={`fleet-model-${g.k}`}>
                  <span className={`${s.typeCode} ${s.slab}`}>{codeOf(m)}</span>
                  <span className={s.cardName}>{m.name}</span>
                  <span className={s.cardMeta}>{BODY_WORD[m.body]} · {WAKE_WORD[m.wake]} · {plural(g.ls.length, 'livery').replace('liverys', 'liveries')}</span>
                  <span className={s.logoRow}>{logos.map((a) => <img key={a!.id} src={logoUrl(a)} alt="" loading="lazy" />)}</span>
                </button>
              )
            })}
          </div>))}
        {cat && group && (
          <div className={`${s.grid} ${s.liveries}`} data-testid="fleet-liveries">
            {group.ls.map((li) => {
              const m = cat.models[li.m], pal = PLANES.find((p) => p.livery === li.id)?.c ?? paletteOf(li.col), a = A.get(li.a)
              return (
                <button key={li.id + li.m} type="button" className={s.livery} style={{ background: pal.paper }} onClick={() => open(li)} data-testid={`fleet-livery-${li.id}`}>
                  <span className={s.livBand} style={{ background: pal.main }} />
                  <span className={`${s.livCode} ${s.slab}`} style={{ color: pal.main }}>{codeOf(m)}</span>
                  <span className={s.livFoot}>
                    {view.mode === 'aircraft' && <Badge a={a} col={pal.main} size={26} />}
                    <span><b>{view.mode === 'airlines' ? m.name : a?.name ?? li.label}</b>{li.label && li.label !== a?.name && <i>{li.label}</i>}</span>
                  </span>
                </button>
              )
            })}
          </div>)}
      </main>
      {story && <div className={`${s.story} ${closing ? s.storyOut : ''}`}><Showcase key={view.story!.livery + view.story!.group} items={story.items} start={story.start} onBack={back} /></div>}
    </div>
  )
}
