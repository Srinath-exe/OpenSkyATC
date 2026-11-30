'use client'
/* The shared parts of the three story pages (/game, /models, /aircraft): the top bar, scroll reveals, numbers that count
   up, the call chain, phone frames and the tech stack panels. Dark, like the game; Playfair headlines with an orange word. */
import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LogoMark } from '@/design'
import s from './story.module.css'
import './devices.css'

export const STORY_LINKS = [{ href: '/game', label: 'The game' }, { href: '/models', label: 'Models' }, { href: '/aircraft', label: 'Fleet' }]

export function StoryNav() {
  const path = usePathname()
  return (
    <header className={s.nav}>
      <Link href="/" className={s.brand}><LogoMark size={22} /><span>OpenATC</span></Link>
      <nav className={s.navLinks} aria-label="Inside OpenATC">
        {STORY_LINKS.map((l) => <Link key={l.href} href={l.href} aria-current={path === l.href ? 'page' : undefined}>{l.label}</Link>)}
        <Link href="/start" className={s.play}>Play</Link>
      </nav>
    </header>
  )
}

/** The page's scroll box (the site's body does not scroll on desktop) and the watcher that reveals parts as they come in. */
export function StoryPage({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const root = ref.current; if (!root) return
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add(s.in); io.unobserve(e.target) } }, { root, threshold: 0.15, rootMargin: '0px 0px -6% 0px' })
    const watch = () => root.querySelectorAll(`.${s.rv}:not(.${s.in})`).forEach((el) => io.observe(el))
    watch(); const mo = new MutationObserver(watch); mo.observe(root, { childList: true, subtree: true })
    // gentle parallax: [data-par="0.1"] moves at that share of the scroll, relative to where it sits
    let raf = 0
    const par = () => { raf = 0; const h = root.clientHeight; root.querySelectorAll<HTMLElement>('[data-par]').forEach((el) => { const r = el.parentElement!.getBoundingClientRect(), k = Number(el.dataset.par) || 0; el.style.transform = `translate3d(0, ${((r.top + r.height / 2 - h / 2) * -k).toFixed(1)}px, 0)` }) }
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(par) }
    root.addEventListener('scroll', onScroll, { passive: true }); par()
    return () => { io.disconnect(); mo.disconnect(); root.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])
  return (
    <div ref={ref} className={`${s.page} ${className}`} data-story-scroll>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;1,400;1,500&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap" />
      {children}
    </div>
  )
}

/** Fades and lifts in when scrolled to; `d` staggers siblings (in steps of 80 ms). */
export function Rv({ children, d = 0, as: Tag = 'div', className = '', style, ...rest }: { children?: React.ReactNode; d?: number; as?: React.ElementType; className?: string; style?: React.CSSProperties } & Record<string, unknown>) {
  return <Tag className={`${s.rv} ${className}`} style={{ ['--d' as string]: `${d * 80}ms`, ...style }} {...rest}>{children}</Tag>
}

/** A number that counts up the first time it is seen. `to` can carry decimals; prefix and suffix stay as written. */
export function Count({ to, dec = 0, pre = '', suf = '', ms = 1400 }: { to: number; dec?: number; pre?: string; suf?: string; ms?: number }) {
  const ref = React.useRef<HTMLSpanElement>(null), [v, setV] = React.useState(0)
  React.useEffect(() => {
    const el = ref.current; if (!el) return
    const root = el.closest('[data-story-scroll]')
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect()
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); return }
      const t0 = performance.now(); const f = () => { const u = Math.min(1, (performance.now() - t0) / ms); setV(to * (1 - Math.pow(1 - u, 3))); if (u < 1) raf = requestAnimationFrame(f) }; raf = requestAnimationFrame(f)
    }, { root, threshold: 0.4 })
    io.observe(el); return () => { io.disconnect(); cancelAnimationFrame(raf) }
  }, [to, ms])
  return <span ref={ref} className={s.num}>{pre}{v.toLocaleString('en', { minimumFractionDigits: dec, maximumFractionDigits: dec })}{suf}</span>
}

/** One spoken call, all the way round: each step lights in turn while a pulse runs along the line. */
export function Chain({ steps }: { steps: { k: string; t: string; m?: string }[] }) {
  return (
    <Rv className={s.chain} style={{ ['--n' as string]: steps.length }}>
      <div className={s.chainLine}><i /></div>
      {steps.map((st, i) => (
        <div key={st.k} className={s.step} style={{ ['--i' as string]: i }}>
          <span className={s.dot}>{String(i + 1).padStart(2, '0')}</span>
          <b>{st.k}</b><span>{st.t}</span>{st.m && <em>{st.m}</em>}
        </div>
      ))}
    </Rv>
  )
}

const MS_WIFI = 'M417-154q-27-27-27-63t27-63q27-27 63-27t63 27q27 27 27 63t-27 63q-27 27-63 27t-63-27Zm209-378.5Q694-505 757-451q14 12 15 30.5T759-388q-14 14-32 13t-33-13q-53-44-106.5-63T480-470q-54 0-107.5 19T266-388q-15 12-33 13t-32-13q-14-14-13-32.5t15-30.5q63-54 131-81.5T480-560q78 0 146 27.5Zm95.5-219Q835-703 926-622q14 13 15.5 31.5T929-558q-14 14-33.5 13.5T861-558q-83-70-178-111t-203-41q-108 0-203 41T99-558q-15 13-34 13.5T32-558q-14-14-13-32.5T34-622q91-81 204.5-129.5T480-800q128 0 241.5 48.5Z'
const MS_CELL = 'M152-80q-14 0-22-9.5t-8-20.5q0-5 2-10.5t7-10.5l698-698q5-5 10.5-7t10.5-2q11 0 20.5 8t9.5 22v683q0 19-13 32t-32 13H152Z'
const MS_BATT = 'M310-80q-12.75 0-21.37-8.63Q280-97.25 280-110v-676q0-12.75 8.63-21.38Q297.25-816 310-816h90v-34q0-12.75 8.63-21.38Q417.25-880 430-880h100q12.75 0 21.38 8.62Q560-862.75 560-850v34h90q12.75 0 21.38 8.62Q680-798.75 680-786v676q0 12.75-8.62 21.37Q662.75-80 650-80H310Z'

/** A real phone (devices.css frames: iPhone 14 Pro, Pixel 6 Pro) drawn at its true size and scaled to its box, with the
 *  status bar of its system (Material Symbols on Android, iOS sizes on the iPhone). iPhone screens want 780 x 1552 images. */
export function Device({ kind, src, alt, tilt = 0 }: { kind: 'iphone' | 'android'; src: string; alt: string; tilt?: number }) {
  const box = React.useRef<HTMLDivElement>(null)
  const W = kind === 'iphone' ? 428 : 404, H = kind === 'iphone' ? 868 : 862
  React.useEffect(() => {
    const el = box.current; if (!el) return
    const fit = () => el.style.setProperty('--k', (el.clientWidth / W).toFixed(4))
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect()
  }, [W])
  return (
    <div ref={box} className={`dv ${s.dev}`} style={{ aspectRatio: `${W} / ${H}`, ['--tilt' as string]: `${tilt}deg` }}>
      <div className={`device ${kind === 'iphone' ? 'device-iphone-14-pro' : 'device-google-pixel-6-pro'} device-black`}>
        <div className="device-frame"><div className={`device-screen ${s.devScreen}`}>
          {kind === 'iphone' ? (
            <div className={`${s.sb} ${s.sbIos}`} aria-hidden="true"><span>9:41</span><span className={s.sbIcons}>
              <svg viewBox="0 0 18 12" width="18" height="12"><rect x="0" y="7.5" width="3.2" height="4.5" rx="1" /><rect x="4.8" y="5.2" width="3.2" height="6.8" rx="1" /><rect x="9.6" y="2.7" width="3.2" height="9.3" rx="1" /><rect x="14.4" y="0" width="3.2" height="12" rx="1" /></svg>
              <svg viewBox="0 0 16 12" width="16" height="12"><path d="M8 2.3c2.2 0 4.2.85 5.7 2.25.12.11.3.1.41-.01l1.1-1.11a.3.3 0 0 0 0-.43A10.3 10.3 0 0 0 8 0 10.3 10.3 0 0 0 .79 3c-.12.12-.12.31 0 .43l1.1 1.11c.11.11.29.12.41.01A8.27 8.27 0 0 1 8 2.3Zm0 3.75c1.2 0 2.36.44 3.25 1.25.12.11.3.1.42-.01l1.1-1.11a.3.3 0 0 0-.01-.44A6.56 6.56 0 0 0 8 4.03 6.56 6.56 0 0 0 3.24 5.74a.3.3 0 0 0-.01.44l1.1 1.11c.12.11.3.12.42.01A4.84 4.84 0 0 1 8 6.05Zm2.2 2.45a.3.3 0 0 0-.01-.44 3.27 3.27 0 0 0-4.38 0 .3.3 0 0 0-.01.44l1.98 2a.3.3 0 0 0 .44 0l1.98-2Z" /></svg>
              <svg viewBox="0 0 28 13" width="27" height="13"><rect x=".5" y=".5" width="24" height="12" rx="3.8" fill="none" stroke="currentColor" strokeOpacity=".35" /><path d="M26 4.3v4.4a2.3 2.3 0 0 0 1.3-2.2A2.3 2.3 0 0 0 26 4.3Z" fillOpacity=".4" /><rect x="2" y="2" width="18" height="9" rx="2.5" /></svg>
            </span></div>
          ) : (
            <div className={`${s.sb} ${s.sbAnd}`} aria-hidden="true"><span>12:30</span><span className={s.sbIcons}>
              {[MS_WIFI, MS_CELL, MS_BATT].map((d) => <svg key={d.slice(0, 12)} viewBox="0 -960 960 960" width="17" height="17"><path d={d} /></svg>)}<span className={s.sbPct}>87%</span>
            </span></div>
          )}
          <img src={src} alt={alt} loading="lazy" />
          <span className={kind === 'iphone' ? s.sbHome : s.sbPill} aria-hidden="true" />
        </div></div>
        <div className="device-stripe" /><div className="device-header" /><div className="device-sensors" /><div className="device-btns" /><div className="device-power" />
      </div>
    </div>
  )
}

export function PhoneShot({ src, alt, tilt = 0 }: { src: string; alt: string; tilt?: number }) {
  return <div className={s.phone} style={{ ['--tilt' as string]: `${tilt}deg` }}><img src={src} alt={alt} loading="lazy" /></div>
}

export function Browser({ src, alt }: { src: string; alt: string }) {
  return <div className={s.browser}><div className={s.browserBar}><i /><i /><i /><span>openatc.aeon-labs.site</span></div><img src={src} alt={alt} loading="lazy" /></div>
}

/** The tech stack: tinted panels of chips, each with its real logo where there is one. */
export function Stack({ groups }: { groups: { title: string; tint: string; items: [string, string?, string?][] }[] }) {
  return (
    <div className={s.stack}>
      {groups.map((g, gi) => (
        <Rv key={g.title} d={gi} className={s.panel} style={{ ['--tint' as string]: g.tint }}>
          <h3>{g.title}</h3>
          <ul>{g.items.map(([name, logo, note]) => <li key={name}>{logo ? <img src={`/showcase/stack/${logo}.svg`} alt="" /> : <i aria-hidden />}<span><b>{name}</b>{note && <small>{note}</small>}</span></li>)}</ul>
        </Rv>
      ))}
    </div>
  )
}

/** A scalloped badge with a number, like a stamp. */
export function Badge({ children, label, tint, rot = 0 }: { children: React.ReactNode; label: string; tint: string; rot?: number }) {
  return <Rv className={s.badge} style={{ ['--tint' as string]: tint, ['--rot' as string]: `${rot}deg` }}><span className={s.badgeShape} aria-hidden /><b>{children}</b><small>{label}</small></Rv>
}

export function Section({ id, eyebrow, title, lead, children, className = '' }: { id?: string; eyebrow: string; title: React.ReactNode; lead?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`${s.section} ${className}`}>
      <Rv as="p" className={s.eyebrow}>{eyebrow}</Rv>
      <Rv as="h2" d={1} className={s.h2}>{title}</Rv>
      {lead && <Rv as="p" d={2} className={s.lead}>{lead}</Rv>}
      {children}
    </section>
  )
}

export const st = s
