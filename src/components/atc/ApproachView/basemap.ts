/* The map under the radar (experimental): a Mapbox map behind the scope's canvas, kept exactly under the radar camera
   (same centre, same metres per pixel, north up), with a choice of looks. Classic is the plain scope with no map. */
import type mapboxgl from 'mapbox-gl'
import type { LocalProjection } from '@/lib/sim/projection'
import type { RadarCamera } from './camera'

export type MapLook = 'classic' | 'dark' | 'grey' | 'satellite' | 'terrain'
export const MAP_LOOKS: { id: MapLook; label: string; title: string; off?: boolean }[] = [
  { id: 'classic', label: 'Classic', title: 'The plain scope, no map' },
  { id: 'dark', label: 'Dark', title: 'Dark map' },
  { id: 'grey', label: 'Grey', title: 'Greyscale map' },
  // Mapbox answers this account's satellite tiles with 429 (raster tiles are billed): shown, not selectable, until decided
  { id: 'satellite', label: 'Satellite', title: 'Satellite imagery is not available yet', off: true },
  { id: 'terrain', label: 'Terrain', title: 'Terrain map' },
]
const STYLE: Record<Exclude<MapLook, 'classic'>, { url: string; filter: string; scrim: number }> = {
  dark: { url: 'mapbox://styles/mapbox/dark-v11', filter: 'none', scrim: 0.05 },
  grey: { url: 'mapbox://styles/mapbox/light-v11', filter: 'grayscale(1) brightness(.5) contrast(1.15)', scrim: 0 },
  satellite: { url: 'mapbox://styles/mapbox/satellite-v9', filter: 'saturate(.85) brightness(.8)', scrim: 0.28 },
  terrain: { url: 'mapbox://styles/mapbox/outdoors-v12', filter: 'brightness(.45) saturate(.75)', scrim: 0.18 },
}

function zoomOf(cam: RadarCamera, proj: LocalProjection): number {
  const mPerDegLng = 6_371_000 * Math.cos(proj.refLat * Math.PI / 180) * Math.PI / 180
  return Math.log2((cam.k * mPerDegLng * 360) / 512)
}

export class Basemap {
  private map: mapboxgl.Map | null = null
  private mb: typeof mapboxgl | null = null
  private look: MapLook = 'classic'
  private last = ''
  private size = ''
  private el: HTMLDivElement
  constructor(private host: HTMLElement) {
    this.el = document.createElement('div')
    Object.assign(this.el.style, { position: 'absolute', inset: '0', pointerEvents: 'none', zIndex: '-1' })
    host.prepend(this.el)
  }

  /** The dark veil the scope paints over the map so its lines and labels read (0..1), or null with no map. */
  get scrim(): number | null { return this.look === 'classic' ? null : STYLE[this.look].scrim }

  async setLook(look: MapLook): Promise<void> {
    this.look = look; this.last = ''
    if (look === 'classic') { this.el.style.display = 'none'; return }
    this.el.style.display = ''; this.el.style.filter = STYLE[look].filter
    if (!this.mb) {
      const { default: mb } = await import('mapbox-gl')
      await import('mapbox-gl/dist/mapbox-gl.css')
      const { MAPBOX_TOKEN } = await import('../MapboxMap/engine')
      mb.accessToken = MAPBOX_TOKEN
      this.mb = mb
    }
    // the map itself is made on the first sync, already over the airport (no tiles fetched for the whole world first)
    if (this.map) this.map.setStyle(STYLE[look].url)
  }

  /** Puts the map under the radar camera. Cheap when nothing moved. */
  sync(cam: RadarCamera, proj: LocalProjection): void {
    if (this.look === 'classic' || !this.mb) return
    if (!this.map) {
      const c0 = proj.toLngLat(cam.x, cam.y)
      this.map = new this.mb.Map({ container: this.el, style: STYLE[this.look].url, interactive: false, attributionControl: true, fadeDuration: 0, center: [c0.lng, c0.lat], zoom: zoomOf(cam, proj), projection: 'mercator' })
      // Mapbox refusing (token, usage limit, bill): no map under the scope, which reads on its own (the Classic look)
      this.map.on('error', (ev) => {
        const err = (ev as { error?: Error & { status?: number } }).error, st = err?.status ?? 0
        if ([401, 402, 403, 429].includes(st) || /Unauthorized|Forbidden|Too Many Requests|Payment Required/i.test(err?.message ?? '')) { this.look = 'classic'; this.el.style.display = 'none' }
      })
    }
    const m = this.map
    const key = `${cam.x.toFixed(1)}|${cam.y.toFixed(1)}|${cam.k.toExponential(5)}|${cam.width}|${cam.height}|${m.loaded() ? 1 : 0}`
    if (key === this.last) return
    this.last = key
    const c = proj.toLngLat(cam.x, cam.y)
    // Mapbox (512 px tiles): pixels per degree of longitude = 512 · 2^z / 360; the scope: k (px per metre) · metres per degree
    const z = zoomOf(cam, proj)
    const sz = `${cam.width}x${cam.height}`; if (sz !== this.size) { this.size = sz; m.resize() }
    m.jumpTo({ center: [c.lng, c.lat], zoom: Math.max(0, Math.min(22, z)) })
  }

  destroy(): void { this.map?.remove(); this.map = null; this.el.remove() }
}
