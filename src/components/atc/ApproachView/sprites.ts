/* Top-view pictures of the traffic for the radar (experimental "real aircraft" look): the game's own 3D model of the type
   in the airline's livery, photographed once from straight above on a transparent background, then drawn on the scope
   as a flat image (no 3D per frame). One small offscreen renderer, one picture at a time, cached per type + airline.
   Each picture also gets a soft black silhouette for the aircraft's shadow on the ground. */
import * as THREE from 'three'
import { instantiate, loadAircraftModel, setGear } from '../WorldMap/models'

const S = 256
export interface TopSprite {
  img: HTMLCanvasElement
  shadow: HTMLCanvasElement
  /** the picture's width in aircraft lengths (multiply by the real length in metres for metres) */
  spanL: number
}

const cache = new Map<string, TopSprite | null>()
const pending = new Set<string>()
let renderer: THREE.WebGLRenderer | null = null, scene: THREE.Scene | null = null
let chain: Promise<void> = Promise.resolve()

function setup() {
  if (renderer) return
  const canvas = document.createElement('canvas'); canvas.width = S; canvas.height = S
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(S, S, false); renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
  scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555a60, 1.5))
  // the sun high and to the south-west, so the wings and fuselage read with a little relief from above
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(-2, 6, 2); scene.add(key)
}

const airline = (cs: string) => cs.match(/^[A-Z]{3}/)?.[0] ?? cs

async function make(type: string, callsign: string): Promise<TopSprite | null> {
  setup()
  const tpl = await loadAircraftModel(type, callsign); if (!tpl) return null
  const g = instantiate(tpl, 1, callsign)
  setGear(g, false)
  g.traverse((o) => { if (o.name === 'windows' || o.name === 'cabin') o.visible = false })
  // wait for the livery textures, as the strip-card pictures do
  const maps: THREE.Texture[] = []
  g.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) if (mat.map) maps.push(mat.map) })
  for (let i = 0; i < 40 && maps.some((t) => !(t.image as HTMLImageElement | undefined)?.width); i++) await new Promise((ok) => setTimeout(ok, 150))
  const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3())
  const half = (Math.max(size.x, size.z) / 2) * 1.04
  // straight down, nose (the model's -z) to the top of the picture, so a heading turns it clockwise from north
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 100)
  cam.position.set(c.x, box.max.y + 10, c.z); cam.up.set(0, 0, -1); cam.lookAt(c.x, c.y, c.z)
  scene!.add(g); renderer!.render(scene!, cam); scene!.remove(g)
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const mat of (Array.isArray(m.material) ? m.material : [m.material])) mat.dispose() })
  const img = document.createElement('canvas'); img.width = S; img.height = S; img.getContext('2d')!.drawImage(renderer!.domElement, 0, 0)
  const shadow = document.createElement('canvas'); shadow.width = S; shadow.height = S
  const sc = shadow.getContext('2d')!; sc.filter = 'blur(4px) brightness(0)'; sc.drawImage(img, 0, 0)
  return { img, shadow, spanL: 2 * half }
}

/** The top-view picture of `type` in `callsign`'s airline colours; undefined while it is being made, null if there is no model. */
export function topSprite(type: string, callsign: string): TopSprite | null | undefined {
  const k = `${type}|${airline(callsign)}`
  if (cache.has(k)) return cache.get(k)
  if (!pending.has(k)) {
    pending.add(k)
    chain = chain.then(() => make(type, callsign)).then((s) => { cache.set(k, s) }, () => { cache.set(k, null) }).finally(() => { pending.delete(k) })
  }
  return undefined
}
