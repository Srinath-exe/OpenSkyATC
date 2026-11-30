/* Which 3D map the game draws for ground and tower: the Mapbox one (MapboxMap, the default) or the classic three.js
   world (WorldMap). Kept per browser once picked in Settings; ?map=mapbox|classic in the URL sets it. Mapbox needs
   NEXT_PUBLIC_MAPBOX_TOKEN (without it: classic). Test runs (?test=1) keep the classic map unless the URL asks. */
import { useSyncExternalStore } from 'react'

export type MapEngine = 'classic' | 'mapbox'
const KEY = 'skycontrol_map_engine'
export const MAPBOX_TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN ?? ''
export const mapboxAvailable = () => MAPBOX_TOKEN.length > 0

const subs = new Set<() => void>()

/* When Mapbox refuses us (a bad token, the usage limit, a bill) or never sends its style, the game falls back to the
   classic map for the rest of this visit (MapboxMap reports it). The player's saved choice is kept, so the next visit
   tries Mapbox again. */
const FALLBACK_KEY = 'atc-mapbox-fallback'
let fallback: string | null = null
try { fallback = typeof window === 'undefined' ? null : window.sessionStorage.getItem(FALLBACK_KEY) } catch { /* storage blocked */ }
/** Why this visit is on the classic map instead of Mapbox, or null. */
export const mapboxFallback = (): string | null => fallback
export function mapboxFailed(reason: string): void {
  if (fallback) return
  fallback = reason
  try { window.sessionStorage.setItem(FALLBACK_KEY, reason) } catch { /* storage blocked */ }
  for (const f of subs) f()
}

export function getMapEngine(): MapEngine {
  const e = pickEngine()
  return e === 'mapbox' && fallback ? 'classic' : e
}
function pickEngine(): MapEngine {
  if (typeof window === 'undefined') return 'classic'
  try {
    const q = new URLSearchParams(window.location.search).get('map')
    if (q === 'mapbox' || q === 'classic') { localStorage.setItem(KEY, q); return q === 'mapbox' && mapboxAvailable() ? 'mapbox' : 'classic' }
    const saved = localStorage.getItem(KEY)
    if (saved === 'classic' || !mapboxAvailable()) return 'classic'
    if (saved !== 'mapbox' && new URLSearchParams(window.location.search).get('test') === '1') return 'classic'
    return 'mapbox'
  } catch { return 'classic' }
}
export function setMapEngine(e: MapEngine): void {
  try { localStorage.setItem(KEY, e) } catch { /* storage blocked */ }
  for (const f of subs) f()
}
export function useMapEngine(): MapEngine {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, getMapEngine, () => 'classic')
}
