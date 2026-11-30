'use client'
/* /embed/fleet: the /aircraft plane card alone, for framing on another site (the author's portfolio). The parent page
   drives it with postMessage, since a frame cannot see the page's scroll:
     in:  { type: 'openatc-fleet', p?: 0..1 (scroll through one loop), roll?: true, pointer?: [x, y] (in this frame's px) }
     out: { type: 'openatc-fleet-now', airline, model, logo, liveries, models, airlines } whenever the aircraft changes
   Only the origins in next.config.js (frame-ancestors) can frame it; messages from other origins are ignored. */
import * as React from 'react'
import { Showcase } from './Showcase'
import { useFleetPool } from './ShowcasePage'

const PARENTS = ['https://srinath.aeon-labs.site', 'http://127.0.0.1:8197']

export function FleetEmbed() {
  const { cat, items } = useFleetPool()
  const p = React.useRef<number | null>(null)
  const [cur, setCur] = React.useState(0), [sel, setSel] = React.useState<number | undefined>(undefined)
  const itemsRef = React.useRef(items); itemsRef.current = items
  const curRef = React.useRef(cur); curRef.current = cur
  const parent = React.useRef<string | null>(null)

  React.useEffect(() => {
    const on = (e: MessageEvent) => {
      if (!PARENTS.includes(e.origin) || !e.data || e.data.type !== 'openatc-fleet') return
      parent.current = e.origin
      const d = e.data as { p?: number; roll?: boolean; pointer?: [number, number] }
      if (typeof d.p === 'number' && Number.isFinite(d.p)) p.current = Math.max(0, Math.min(1, d.p))
      if (d.roll && itemsRef.current.length > 1) { let i = curRef.current; while (i === curRef.current) i = Math.floor(Math.random() * itemsRef.current.length); setSel(i) }
      if (d.pointer) window.dispatchEvent(new PointerEvent('pointermove', { clientX: d.pointer[0], clientY: d.pointer[1], pointerType: 'mouse' }))
    }
    window.addEventListener('message', on); return () => window.removeEventListener('message', on)
  }, [])

  // tell the parent what is on the card (and ask for the scroll position once it is listening)
  React.useEffect(() => {
    const P = items[cur]; if (!P || !cat) return
    const msg = { type: 'openatc-fleet-now', airline: P.airline, model: `${P.maker.charAt(0)}${P.maker.slice(1).toLowerCase()} ${P.variant}`, logo: P.logo ? new URL(P.logo, location.href).href : null,
      liveries: cat.liveries.length, models: cat.models.length, airlines: cat.airlines.filter((a) => a.id !== 'HOUSE').length }
    for (const o of parent.current ? [parent.current] : PARENTS) { try { window.parent.postMessage(msg, o) } catch { /* not that parent */ } }
  }, [cur, items, cat])

  const drive = React.useCallback(() => p.current, [])
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#0c0c0d', overflow: 'hidden' }}>
      {items.length > 0 && <Showcase items={items} start={0} embed drive={drive} select={sel} onIndex={(i) => { setCur(i); setSel(i) }} />}
    </div>
  )
}
