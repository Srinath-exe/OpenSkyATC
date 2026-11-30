'use client'
/* /aircraft: the front window of the game. The plane card plays as the page scrolls (one loop, then the page moves on),
   a die rolls another aircraft and livery, and "Explore the fleet" opens /fleet; below it, what else is in the game. */
import * as React from 'react'
import Link from 'next/link'
import { Showcase } from './Showcase'
import { FleetMarquee } from './FleetMarquee'
import { planeFor, PLANES, type Catalog, type Plane } from './plane'
import { StoryNav } from '@/game/Story/Story'
import { SiteFooter } from '@/app/_lib/SiteFooter'
import s from './ShowcasePage.module.css'

const ICAO = 'KSFO'
// who the aircraft, liveries, logos and airline names come from (the full model list is in /models/fleet/NOTICE.txt)
const CREDITS: { what: string; who: string; links: [string, string][]; licence: string }[] = [
  { what: '3D models and liveries', who: 'The FlightGear community: Ian (Yves) Tolosa (A220, A330neo, A350, A380, 737 classics and 737-900ER, 747, 767, 777, 787, ATR), Brett Harrison (A319, A320, A321, 717, 737-800, 757, and the A330 and A340 liveries), Innis Cunningham (A330 and A340, the original 737-300) and many more',
    links: [['FlightGear AI aircraft', 'https://gitlab.com/flightgear/fgdata/-/tree/next/AI/Aircraft'], ['Every model and author', '/models/fleet/NOTICE.txt'], ['FlightGear', 'https://www.flightgear.org']], licence: 'GNU GPL v2, converted to glTF and WebP by OpenATC' },
  { what: 'Airline logos', who: 'The airline-logos collection by Jxck-S (FlightAware’s logo set)', links: [['Jxck-S/airline-logos', 'https://github.com/Jxck-S/airline-logos']], licence: 'Marks belong to each airline' },
  { what: 'Airline names and codes', who: 'OpenFlights', links: [['OpenFlights data', 'https://openflights.org/data.php']], licence: 'ODbL 1.0' },
]
const FEATURES: { img: string; title: string; text: string; href: string; cta: string }[] = [
  { img: '0060', title: 'Approach', text: 'Vector and sequence the arrivals onto final, on a live radar.', href: `/play?icao=${ICAO}&position=approach`, cta: 'Work approach' },
  { img: '0540', title: 'Tower', text: 'Runways: land them, launch them, keep the spacing.', href: `/play?icao=${ICAO}&position=tower`, cta: 'Work tower' },
  { img: '1020', title: 'Ground', text: 'Pushbacks and taxi routes, from the gate to the runway and back.', href: `/play?icao=${ICAO}&position=ground`, cta: 'Work ground' },
  { img: '0900', title: 'Your voice', text: 'Press to talk and give the clearance out loud; the pilots read it back.', href: '/settings', cta: 'Voice and settings' },
  { img: '1260', title: 'Airports', text: 'Real airports with their own runways, taxiways and gates.', href: '/airports', cta: 'See the airports' },
  { img: '0780', title: 'Learn', text: 'One short course on the live map, before your first shift.', href: '/learn', cta: 'Start the course' },
]

function Die({ face, spin }: { face: number; spin: number }) {
  const P: Record<number, [number, number][]> = { 1: [[12, 12]], 2: [[7, 7], [17, 17]], 3: [[7, 7], [12, 12], [17, 17]], 4: [[7, 7], [17, 7], [7, 17], [17, 17]], 5: [[7, 7], [17, 7], [12, 12], [7, 17], [17, 17]], 6: [[7, 6], [17, 6], [7, 12], [17, 12], [7, 18], [17, 18]] }
  return (
    <svg key={spin} className={s.die} viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="currentColor" />
      {P[face].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" className={s.pip} />)}
    </svg>
  )
}

/** The fleet catalogue and the dice pool: airliners of airlines with a logo, the Emirates A380 first, the rest shuffled. */
export function useFleetPool(): { cat: Catalog | null; items: Plane[] } {
  const [cat, setCat] = React.useState<Catalog | null>(null)
  React.useEffect(() => { fetch('/fleet/catalog.json').then((r) => r.json()).then(setCat).catch(() => {}) }, [])
  const items: Plane[] = React.useMemo(() => {
    if (!cat) return []
    const A = new Map(cat.airlines.map((a) => [a.id, a]))
    const pool = cat.liveries.filter((li) => { const m = cat.models[li.m]; return A.get(li.a)?.logo && (m.body === 'wide' || m.body === 'narrow') && !li.cargo && !m.cargo })
    const first = pool.find((li) => li.id === PLANES[0].livery)
    const rest = pool.filter((li) => li !== first)
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]] }
    return (first ? [first, ...rest] : rest).map((li) => planeFor(cat, li))
  }, [cat])
  return { cat, items }
}

export function ShowcasePage() {
  const { cat, items } = useFleetPool()
  const [cur, setCur] = React.useState(0), [sel, setSel] = React.useState<number | undefined>(undefined)
  const [face, setFace] = React.useState(5), [spin, setSpin] = React.useState(0)
  const roll = () => { if (items.length < 2) return; let i = cur; while (i === cur) i = Math.floor(Math.random() * items.length); setSel(i); setFace(1 + Math.floor(Math.random() * 6)); setSpin((n) => n + 1) }
  const P = items[cur]

  const page = React.useRef<HTMLDivElement>(null), hero = React.useRef<HTMLElement>(null)
  // scrolling through the tall hero plays one loop of the card
  const drive = React.useCallback(() => { const pg = page.current, h = hero.current; if (!pg || !h) return null; return (pg.scrollTop - h.offsetTop) / Math.max(1, h.offsetHeight - pg.clientHeight) }, [])
  const total = cat ? { l: cat.liveries.length, m: cat.models.length, a: cat.airlines.filter((a) => a.id !== 'HOUSE').length } : null

  return (
    <div ref={page} className={s.page}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Archivo+Black&family=Playfair+Display:wght@400;500&display=swap" />
      <StoryNav />

      <section ref={hero} className={s.hero}>
        <div className={s.sticky}>
          <div className={s.copy}>
            <p className={s.eyebrow}>The fleet</p>
            <h1 className={s.h1}>Every aircraft, in its own colours.</h1>
            <p className={s.lead}>{total ? `${total.l.toLocaleString('en')} liveries on ${total.m} aircraft models, from ${total.a} airlines: the same 3D models that fly in the game.` : 'The same 3D models that fly in the game.'} Scroll to play it, roll the dice for another.</p>
            {P && <div className={s.now}>{P.logo ? <img src={P.logo} alt="" /> : null}<span><b>{P.airline}</b>{P.maker.charAt(0) + P.maker.slice(1).toLowerCase()} {P.variant}</span></div>}
            <div className={s.ctas}>
              <button type="button" className={s.roll} onClick={roll} disabled={items.length < 2} data-testid="showcase-roll"><Die face={face} spin={spin} />Roll the dice</button>
              <Link href="/fleet" className={s.deep}>Explore the fleet in depth <span aria-hidden>→</span></Link>
            </div>
          </div>
          <div className={s.cardBox}>
            <div className={s.card}>
              {items.length > 0 && <Showcase items={items} start={0} embed drive={drive} select={sel} onIndex={(i) => { setCur(i); setSel(i) }} />}
            </div>
          </div>
        </div>
      </section>

      <FleetMarquee cat={cat} scroller={page} />

      <section className={s.more}>
        <h2 className={s.h2}>What&rsquo;s in it</h2>
        <p className={s.sub}>An air traffic control game in your browser: three seats, real airports, your own voice on the radio.</p>
        <div className={s.grid}>
          {FEATURES.map((f) => (
            <Link key={f.title} href={f.href} className={s.feat}>
              <span className={s.shot}><img src={`/landing/sfo/f/${f.img}.webp`} alt="" loading="lazy" /></span>
              <b>{f.title}</b><span className={s.ftext}>{f.text}</span><em>{f.cta} <span aria-hidden>→</span></em>
            </Link>
          ))}
        </div>
        <div className={s.credits} id="credits">
          <h2 className={s.h2}>Who made the aircraft</h2>
          <p className={s.sub}>Every plane here is somebody&rsquo;s shared work. Thank you.</p>
          <ul className={s.credList}>
            {CREDITS.map((c) => (
              <li key={c.what}>
                <span className={s.credWhat}>{c.what}</span>
                <span className={s.credWho}>{c.who}</span>
                <span className={s.credLinks}>{c.links.map(([label, href]) => <a key={href} href={href} target={href.startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer">{label} <span aria-hidden>↗</span></a>)}</span>
                <span className={s.credLic}>{c.licence}</span>
              </li>
            ))}
          </ul>
          <p className={s.credNote}>Airline names, logos and liveries, and aircraft names, belong to their owners. They appear only to tell aircraft apart; no airline, manufacturer or author endorses OpenATC. <Link href="/credits">All credits</Link></p>
        </div>
        <div className={s.end}>
          <h2 className={s.h2}>Take the first shift.</h2>
          <div className={s.ctas}><Link href="/start" className={s.roll}>Play now</Link><Link href="/game#get-the-app" className={s.deep}>iPhone &amp; Android <span aria-hidden>→</span></Link></div>
        </div>
      </section>
      <div className={s.foot}><SiteFooter /></div>
    </div>
  )
}

