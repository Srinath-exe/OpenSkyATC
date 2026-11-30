'use client'
/* /lab/showcase: the big jets, one at a time, as a scroll-driven run of posters that loops for ever.
   The model never cuts; every change of layout happens under a wipe (a panel, a block of type, a curtain of bars).
   Time t runs 0..18 s of "scroll time" and wraps; the camera is keyframed in it and each poster layer is a function of it.
   Tabs switch the aircraft (each in another airline's livery and palette) under a full-screen curtain. */
import * as React from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { FLEET_V, fleetTexAlpha, fleetTexUrl, loadFleetIndex } from '@/components/atc/WorldMap/fleet'
import { forwardOf, measureAircraft } from '@/components/atc/aircraftLights'
import { rubberGear } from '@/components/atc/gearLook'
import s from './Showcase.module.css'
import { PLANES, type Plane } from './plane'

const T_END = 18, VH_PER_S = 32, CYCLES = 3

const cl = (x: number) => Math.min(1, Math.max(0, x))
const rg = (t: number, a: number, b: number) => cl((t - a) / (b - a))
const ease = (x: number) => x * x * (3 - 2 * x)
const eo = (x: number) => 1 - (1 - x) ** 3
const on = (t: number, a: number, b: number) => (t >= a && t < b ? '1' : '0')
const mixHex = (a: string, b: string, u: number) => { const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * u)).join(',')})` }

// camera keys: t, azimuth (0 = nose on, 90 = side with the nose to the right), elevation, size (plane length / poster width),
// look-at along the fuselage (+ = nose), look-at height, screen shift x / y (poster widths), roll (deg). The last key equals
// the first, so the loop has no seam.
type Key = [number, number, number, number, number, number, number, number, number]
const KEYS: Key[] = [
  [0, 62, 6, 0.7, 0, 0.1, 0, 0.16, 0],
  [0.9, 62, 6, 0.9, 0, 0.1, 0, 0.12, 0],
  [2.6, 54, 8, 0.96, 0, 0.1, 0, 0.14, 0],
  [3.3, -34, 14, 0.98, 0.05, 0.1, 0, 0.2, 0],
  [4.5, -8, 10, 1.02, 0.05, 0.1, 0, 0.2, 0],
  [5.2, 90, 3, 0.92, 0, 0.1, 0, 0.22, 0],
  [6.8, 96, 3, 0.98, 0, 0.1, 0, 0.22, 0],
  [7.5, 152, 7, 1.9, -0.32, 0.14, 0, 0.05, 0],
  [9.8, 141, 9, 2.1, -0.32, 0.14, 0, 0.05, 0],
  [10.4, 112, 4, 0.92, 0, 0.1, 0, 0.18, -7],
  [10.9, 1.5, 2.5, 1.5, 0, 0.1, 0, 0.2, 0],
  [12.4, -1.5, 3, 1.6, 0, 0.1, 0, 0.2, 0],
  [12.95, -90, 2, 0.96, 0, 0.1, 0, 0.24, 0],
  [14.1, -92, 2, 0.98, 0, 0.1, 0, 0.24, 0],
  [14.7, -60, 55, 0.82, 0, 0.05, 0, 0.06, 0],
  [15.2, -40, 84, 0.8, 0, 0.05, 0, 0.06, 0],
  [15.95, 4, 84, 0.86, 0, 0.05, 0, 0.06, 0],
  [16.35, 172, 6, 2.2, -0.36, 0.14, 0, 0.06, 9],
  [17.25, 182, 8, 2.0, -0.36, 0.14, 0, 0.06, 4],
  [17.75, 62, 6, 0.7, 0, 0.1, 0, 0.16, 0],
  [18, 62, 6, 0.7, 0, 0.1, 0, 0.16, 0],
]
// the first screen is at T0 seconds, once the colour has filled the card and the big type is up (t = 0, a small square
// still opening, is only passed through on the way round)
const T0 = 1.5
function camAt(t: number): number[] {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++
  const a = KEYS[i], b = KEYS[i + 1], u = ease(rg(t, a[0], b[0]))
  return a.map((v, k) => (k === 0 ? t : v + (b[k] - v) * u))
}

type St = Partial<Record<'opacity' | 'clipPath' | 'transform' | 'background', string>>
let PAL = PLANES[0].c, CUR: Plane = PLANES[0]
// the poster layers (back = behind the aircraft, front = over it)
const FX: Record<string, (t: number) => St> = {
  base: (t) => ({ opacity: on(t, 0, 3.4) }),
  red1: (t) => { const u = eo(rg(t, 0.05, 0.95)), k = (1 - u) * 50; return { opacity: on(t, 0, 3.4), background: mixHex(PAL.light, PAL.main, rg(t, 0.3, 1)), clipPath: `inset(${k * 0.68}% ${k * 0.6}% ${k * 0.76}% ${k * 0.6}%)` } },
  big1: (t) => { const up = eo(rg(t, 0.45, 1.5)), out = ease(rg(t, 2.15, 2.8)); return { opacity: on(t, 0.3, 2.9), transform: `translateY(${(1 - up) * 60 - out * 130}%)` } },
  white1: (t) => { const u = eo(rg(t, 2.65, 3.1)); return { opacity: on(t, 2.6, 5.0), clipPath: `inset(0 0 ${(1 - u) * 100}% 0)` } },
  typeB: (t) => ({ opacity: on(t, 2.9, 4.95) }),
  red2: (t) => { const u = eo(rg(t, 4.35, 4.9)); return { opacity: on(t, 4.3, 7.5), clipPath: `inset(${(1 - u) * 100}% 0 0 0)` } },
  stack: (t) => { const big = ease(rg(t, 6.55, 7.15)); return { opacity: on(t, 4.75, 7.3), transform: `scale(${1 + big * 0.9}) translateY(${-big * 6}%)` } },
  black1: (t) => { const u = eo(rg(t, 6.85, 7.3)); return { opacity: on(t, 6.8, 10.7), clipPath: `inset(0 0 0 ${(1 - u) * 100}%)` } },
  ghost: (t) => ({ opacity: String(0.55 * rg(t, 7.3, 8.0) * (1 - rg(t, 9.9, 10.2))) }),
  split: (t) => { const u = eo(rg(t, 10.0, 10.5)); return { opacity: on(t, 9.95, 10.9), clipPath: `polygon(0 0, ${u * 160}% 0, ${u * 160 - 60}% 100%, 0 100%)` } },
  navy: (t) => { const u = eo(rg(t, 10.4, 10.8)); return { opacity: on(t, 10.35, 13.1), clipPath: `inset(0 0 ${(1 - u) * 100}% 0)` } },
  serif: (t) => ({ opacity: on(t, 10.7, 12.9) }),
  redDiag: (t) => { const u = eo(rg(t, 12.2, 12.8)); return { opacity: on(t, 12.15, 14.5), clipPath: `polygon(${100 - u * 160}% 0, 100% 0, 100% 100%, ${160 - u * 160}% 100%)` } },
  chev: (t) => { const u = eo(rg(t, 12.7, 13.25)), out = ease(rg(t, 14.0, 14.45)); return { opacity: on(t, 12.65, 14.5), transform: `translateY(${(1 - u) * 70 + out * 80}%)` } },
  red3: (t) => { const u = eo(rg(t, 14.1, 14.65)); return { opacity: on(t, 14.05, 16.3), clipPath: `circle(${u * 150}% at 0% 100%)` } },
  stackH: (t) => ({ opacity: String(rg(t, 14.6, 15.1) * (1 - rg(t, 15.7, 16))) }),
  bars: (t) => ({ opacity: on(t, 15.5, 16.4) }),
  white2: (t) => ({ opacity: on(t, 16.05, 99) }),
  rows: (t) => { const out = ease(rg(t, 17.1, 17.6)); return { opacity: on(t, 16.0, 17.7), transform: `translateX(${-(t - 16) * 9 - out * 120}%)` } },
  // front
  para: (t) => ({ opacity: String(rg(t, 3.3, 3.8) * (1 - rg(t, 4.5, 4.8))) }),
  specC: (t) => ({ opacity: String(rg(t, 5.3, 5.8) * (1 - rg(t, 6.6, 6.9))) }),
  blocks: (t) => { const u = eo(rg(t, 7.25, 7.7)), out = ease(rg(t, 7.7, 8.0)); return { opacity: on(t, 7.2, 8.05), transform: `translateX(${(-1 + u) * 100 + out * 100}%)` } },
  bar: (t) => { const u = eo(rg(t, 7.75, 8.25)); return { opacity: String(1 - rg(t, 9.8, 10.1)), clipPath: `inset(0 ${(1 - u) * 100}% 0 0)` } },
  small: (t) => ({ opacity: String(rg(t, 11.6, 12.1) * (1 - rg(t, 12.2, 12.4))) }),
  specG: (t) => ({ opacity: String(rg(t, 13.2, 13.6) * (1 - rg(t, 13.9, 14.1))) }),
  // the little mark that ends one loop and starts the next
  mark: (t) => { const u = t > 9 ? eo(rg(t, 17.55, 17.85)) : 1 - rg(t, 0.1, 0.5); return { opacity: String(u), transform: `translateY(${(1 - u) * 40}%)` } },
}
const typed = (txt: string, t: number, a: number, b: number) => txt.slice(0, Math.round(rg(t, a, b) * txt.length))
// the code in big type fills about the same width whatever its length
const fit = (code: string, base: number) => `calc(${Math.min(base, (base * 4.2) / code.length)} * var(--u))`

/** embed: fills its parent (a full-height column) instead of the window, without tabs or Back; select / onIndex let the parent pick the aircraft. */
export function Showcase({ items = PLANES, start = 0, onBack, embed = false, select, onIndex, spill = 4, drive }: { items?: Plane[]; start?: number; onBack?: () => void; embed?: boolean; select?: number; onIndex?: (i: number) => void; spill?: number; drive?: () => number | null } = {}) {
  const front = React.useRef<HTMLDivElement>(null), scroller = React.useRef<HTMLDivElement>(null), host = React.useRef<HTMLDivElement>(null), poster = React.useRef<HTMLDivElement>(null), curtain = React.useRef<HTMLDivElement>(null)
  const refs = React.useRef<Record<string, HTMLElement | null>>({})
  const reg = (id: string) => (el: HTMLElement | null) => { refs.current[id] = el }
  const [idx, setIdx] = React.useState(start), [shown, setShown] = React.useState(start), [status, setStatus] = React.useState('loading…'), [moved, setMoved] = React.useState(false)
  const api = React.useRef<{ load: (i: number) => Promise<void>; redraw: () => void; restart: () => void } | null>(null)
  const P = items[shown]
  // drive: the page's own scroll plays the card instead (returns 0..1 through one loop, from the first screen back to it)
  const driveRef = React.useRef(drive); driveRef.current = drive

  React.useEffect(() => {
    const el = host.current!, R = refs.current, sc = scroller.current!
    CUR = items[start]; PAL = CUR.c
    // ?studio=az,el,size,sy[,tx,ty] tries another camera for the studio poster (10.9–12.4 s) without changing the sequence
    const tryCam = new URLSearchParams(location.search).get('studio')?.split(',').map(Number)
    if (tryCam && tryCam.length >= 4 && tryCam.every(Number.isFinite)) for (const k of KEYS) if (k[0] === 10.9 || k[0] === 12.4) { k[1] = tryCam[0]; k[2] = tryCam[1]; k[3] = tryCam[2]; k[7] = tryCam[3]; if (tryCam.length > 4) k[4] = tryCam[4]; if (tryCam.length > 5) k[5] = tryCam[5] }
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio)); renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0
    el.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8178, 0.9); scene.add(hemi)
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 4); scene.add(key)
    const rim = new THREE.DirectionalLight(PAL.rim, 0); rim.position.set(-4, 2, -3); scene.add(rim)
    const c = document.createElement('canvas'); c.width = c.height = 128; const g2 = c.getContext('2d')!
    const grd = g2.createRadialGradient(64, 64, 4, 64, 64, 64); grd.addColorStop(0, 'rgba(0,0,0,0.42)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g2.fillStyle = grd; g2.fillRect(0, 0, 128, 128)
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }))
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; scene.add(shadow)
    const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 100)
    let dirty = true, alive = true, current: THREE.Group | null = null

    // each aircraft from the game's own fleet in its livery: nose to +x, length 1, centred, wheels on y = 0; built once
    const built = new Map<number, Promise<{ g: THREE.Group; sz: THREE.Vector3 }>>(), texL = new THREE.TextureLoader(), gltf = new GLTFLoader()
    const build = (i: number) => {
      let p = built.get(i); if (p) return p
      const pl = items[i]
      p = loadFleetIndex().then(async (ix) => {
        const m = ix?.models[pl.model], lv = m?.liveries[pl.livery]; if (!m || !lv) throw new Error(`no ${pl.model} ${pl.livery}`)
        const gl = await gltf.loadAsync(`/models/fleet/${m.glb}?v=${FLEET_V}`), root = gl.scene, waits: Promise<unknown>[] = []
        root.traverse((o) => {
          const mesh = o as THREE.Mesh; if (!mesh.isMesh) return
          for (const mat of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as THREE.MeshStandardMaterial[]) {
            const file = mat.name.startsWith('tex:') ? mat.name.slice(4) : null, h = file ? lv.tex[file] : null
            mat.envMapIntensity = 0.42
            if (!h) continue
            waits.push(new Promise((ok) => { const tx = texL.load(fleetTexUrl(h), ok, undefined, ok); tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = renderer.capabilities.getMaxAnisotropy(); mat.map = tx }))
            mat.alphaTest = fleetTexAlpha(h) ? 0.5 : 0; mat.metalness = 0.08; mat.roughness = 0.62; mat.needsUpdate = true
          }
        })
        await Promise.all(waits)
        rubberGear(root)
        const holder = new THREE.Group(); holder.add(root)
        const { frame } = measureAircraft(holder), f = forwardOf(frame)
        holder.rotation.y = f.x < -0.5 ? Math.PI : f.z > 0.5 ? Math.PI / 2 : f.z < -0.5 ? -Math.PI / 2 : 0
        holder.scale.setScalar(1 / frame.L); holder.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(holder), ctr = box.getCenter(new THREE.Vector3())
        holder.position.set(-ctr.x, -box.min.y, -ctr.z)
        const g = new THREE.Group(); g.add(holder)
        return { g, sz: box.getSize(new THREE.Vector3()) }
      })
      built.set(i, p); return p
    }
    const load = async (i: number) => {
      const { g, sz } = await build(i); if (!alive) return
      if (current) scene.remove(current)
      current = g; scene.add(g); shadow.scale.set(sz.x * 1.1, sz.z * 1.1, 1)
      CUR = items[i]; PAL = CUR.c; rim.color.setHex(PAL.rim); dirty = true
    }
    api.current = { load, redraw: () => { dirty = true }, restart: () => { dirty = true } }
    load(start).then(() => { setStatus(''); for (const k of [start + 1, start - 1]) if (items[k]) void build(k).catch(() => {}) }).catch((e) => setStatus('could not load: ' + String(e)))

    // infinite scroll: the track holds a few loops; the view starts in the middle one and is moved back by one loop
    // whenever it nears either end, while scroll time keeps running (it is shown modulo one loop)
    let tNow = 0, tGoal = 0, W = 0, H = 0, posterW = 1, cyc = 1, cx = 0, cy = 0
    const goal = () => {
      cyc = (sc.scrollHeight - sc.clientHeight) / CYCLES
      if (sc.scrollTop < cyc * 0.5) { sc.scrollTop += cyc; tNow += T_END }
      else if (sc.scrollTop > cyc * 2.5) { sc.scrollTop -= cyc; tNow -= T_END }
      tGoal = (sc.scrollTop / Math.max(1, cyc)) * T_END
      if (Math.abs(tGoal - tNow) > 0.0005) dirty = true
      if (Math.abs(sc.scrollTop / Math.max(1, cyc) - (1 + T0 / T_END)) > 0.02 && !moved) setMoved(true)
    }
    // embedded: the stage is the card's height, and the (fixed, so it can overflow the card) canvas is centred on the card
    const place = () => {
      if (!embed) return
      const st = poster.current?.parentElement; if (st) st.style.height = `${sc.clientHeight}px`
      const r = sc.getBoundingClientRect(), ox = r.width * spill, oy = r.height * spill
      const L = Math.max(0, r.left - ox), T = Math.max(0, r.top - oy), Rt = Math.min(window.innerWidth, r.right + ox), B = Math.min(window.innerHeight, r.bottom + oy)
      Object.assign(el.style, { inset: 'auto', left: `${L}px`, top: `${T}px`, width: `${Rt - L}px`, height: `${B - T}px` })
      cx = r.left + r.width / 2 - L; cy = r.top + r.height / 2 - T
    }
    const size = () => { place(); W = el.clientWidth; H = el.clientHeight; if (!embed) { cx = W / 2; cy = H / 2 } renderer.setSize(W, H, false); posterW = Math.min(poster.current?.offsetWidth ?? W, 0.72 * (poster.current?.offsetHeight ?? H)); dirty = true }
    size(); cyc = (sc.scrollHeight - sc.clientHeight) / CYCLES; sc.scrollTop = cyc * (1 + T0 / T_END); tGoal = tNow = T_END + T0
    sc.addEventListener('scroll', goal, { passive: true }); window.addEventListener('resize', size)
    // a new aircraft starts from the first shot: driven, the scroll position at the switch becomes the loop's start
    // (time is shown modulo one loop, so scrolling back past it plays the loop's end, which equals its start)
    let dvOff = 0
    api.current.restart = () => {
      if (driveRef.current) dvOff = Math.max(0, Math.min(1, driveRef.current() ?? 0))
      else sc.scrollTop = cyc * (1 + T0 / T_END)
      tGoal = tNow = T_END + T0; dirty = true
    }
    const ro = embed ? new ResizeObserver(() => size()) : null; ro?.observe(sc)
    // on the desk the wheel anywhere on the page (but over the chip rows) drives the card
    const own = (e: Event) => !!(e.target as HTMLElement | null)?.closest?.('[data-own-scroll], input, textarea')
    const wheel = (e: WheelEvent) => { if (embed && !driveRef.current && !sc.contains(e.target as Node) && !own(e) && Math.abs(e.deltaY) > Math.abs(e.deltaX)) sc.scrollTop += e.deltaY }
    window.addEventListener('wheel', wheel, { passive: true })
    const unsnap = () => window.removeEventListener('wheel', wheel)
    // on the desk: the card and the camera lean with the pointer (a few degrees), so the card has depth and the plane turns with it
    let mx = 0, my = 0, tX = 0, tY = 0
    const lean = (e: PointerEvent) => { mx = (e.clientX / window.innerWidth) * 2 - 1; my = (e.clientY / window.innerHeight) * 2 - 1 }
    if (embed) window.addEventListener('pointermove', lean, { passive: true })
    // phones: the gyro leans the card instead (tilt left/right and toward/away from you, measured from how the phone was
    // first held). iOS asks for permission, which it only allows from a tap, so the first touch asks once.
    let b0: number | null = null
    const clamp = (x: number) => Math.max(-1, Math.min(1, x))
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      if (b0 == null) b0 = e.beta
      // ease the rest position toward how the phone is held now, so a new grip becomes the new level
      b0 += (e.beta - b0) * 0.004
      mx = clamp(e.gamma / 22); my = clamp((e.beta - b0) / 18)
    }
    const touchLean = embed && window.matchMedia('(pointer: coarse)').matches
    const askGyro = () => {
      const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
      if (D.requestPermission) D.requestPermission().then((r) => { if (r === 'granted') window.addEventListener('deviceorientation', tilt) }).catch(() => {})
    }
    if (touchLean && typeof DeviceOrientationEvent !== 'undefined') {
      const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }
      if (D.requestPermission) window.addEventListener('touchend', askGyro, { once: true })
      else window.addEventListener('deviceorientation', tilt)
      // a finger on the screen is not a pointer to lean toward once the gyro is driving
      window.removeEventListener('pointermove', lean)
    }
    const tmp = new THREE.Vector3()
    const frameAt = (t: number) => {
      const [, az, elv, sz, tx, ty, sx, sy, roll] = camAt(t), k = posterW / H, fov = 30 * Math.PI / 180
      const d = 1 / (sz * k * 2 * Math.tan(fov / 2)), a = (az + tX * 7) * Math.PI / 180, e = Math.min(86, elv - tY * 3.5) * Math.PI / 180
      const tgt = tmp.set(tx, ty, 0)
      camera.aspect = W / H; camera.position.set(tgt.x + d * Math.cos(e) * Math.cos(a), tgt.y + d * Math.sin(e), tgt.z + d * Math.cos(e) * Math.sin(a))
      camera.up.set(0, 1, 0); camera.lookAt(tgt); camera.rotateZ(roll * Math.PI / 180)
      camera.setViewOffset(W, H, -sx * posterW - (cx - W / 2), -sy * posterW - (cy - H / 2), W, H); camera.near = d * 0.05; camera.far = d * 20; camera.updateProjectionMatrix()
      const dark = rg(t, 6.9, 7.4) * (1 - rg(t, 10.0, 10.5))
      // the key light travels with the camera, 60° to one side and high, so no face of the aircraft is lit flat-on (white paint burnt out)
      const ka = a + 1.05; key.position.set(Math.cos(ka) * 3, 7, Math.sin(ka) * 3)
      key.intensity = 1.45 - dark * 0.9; hemi.intensity = 0.42 - dark * 0.26; rim.intensity = dark * 3.2; renderer.toneMappingExposure = 0.82 - dark * 0.06
      shadow.material.opacity = 1 - dark * 0.8
    }
    const apply = (t: number) => {
      for (const id in FX) { const n = R[id]; if (n) Object.assign(n.style, FX[id](t)) }
      const pl = CUR
      const tb = R.typeBtext; if (tb) tb.textContent = typed(pl.code, t, 3.0, 3.9)
      const sf = R.serifText; if (sf) sf.innerHTML = typed(pl.nick, t, 10.85, 11.8).replace('\n', '<br>')
      // the card is a touch larger than its column (scale 1.07), so a lean never shows an edge
      if (embed) { const tf = `perspective(1800px) rotateY(${tX * 4}deg) rotateX(${-tY * 3}deg) scale(1.07)`; if (poster.current) poster.current.style.transform = tf; if (front.current) front.current.style.transform = tf; const gl = R.glare; if (gl) gl.style.background = `radial-gradient(120% 70% at ${50 + tX * 40}% ${30 + tY * 30}%, rgba(255,255,255,.16), rgba(255,255,255,0) 55%)` }
      const bs = R.bars; if (bs) Array.from(bs.children).forEach((b, i) => { (b as HTMLElement).style.transform = `scaleY(${eo(rg(t, 15.6 + (4 - i) * 0.09, 15.85 + (4 - i) * 0.09))})` })
    }
    let raf = 0
    // the card can move without changing size (the phone pane opening beside it): keep the canvas centred on it
    let frame = 0, lastBox = '', shownMove = false
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const dv = driveRef.current?.()
      if (dv != null) { tGoal = T_END + T0 + (Math.max(0, Math.min(1, dv)) - dvOff) * T_END; if (!shownMove && dv > 0.01) { shownMove = true; setMoved(true) } }
      if (embed && (dv != null || ++frame % 20 === 0)) { const r = sc.getBoundingClientRect(), k = `${r.left}|${r.top}|${r.width}|${r.height}|${window.innerWidth}|${window.innerHeight}`; if (k !== lastBox) { lastBox = k; size() } }
      const dt = tGoal - tNow
      if (Math.abs(dt) > 0.0005) { tNow += dt * 0.1; dirty = true } else if (tNow !== tGoal) { tNow = tGoal; dirty = true }
      if (Math.abs(mx - tX) + Math.abs(my - tY) > 0.001) { tX += (mx - tX) * 0.08; tY += (my - tY) * 0.08; dirty = true }
      if (!dirty) return
      const t = ((tNow % T_END) + T_END) % T_END
      dirty = false; frameAt(t); apply(t); renderer.render(scene, camera)
    }
    loop()
    return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('pointermove', lean); window.removeEventListener('deviceorientation', tilt); window.removeEventListener('touchend', askGyro); sc.removeEventListener('scroll', goal); window.removeEventListener('resize', size); ro?.disconnect(); unsnap(); renderer.dispose(); el.removeChild(renderer.domElement) }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => { if (!onBack) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onBack() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onBack])

  // switching aircraft: a curtain in the new airline's colour crosses the screen; the model and posters change behind it
  const pick = (i: number) => {
    if (i === idx) return
    setIdx(i); if (!embed) scroller.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
    const cu = curtain.current; if (!cu) return
    cu.style.background = items[i].c.main
    cu.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], { duration: 380, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' }).finished
      .then(() => api.current?.load(i)).then(() => { api.current?.restart(); setShown(i); onIndex?.(i); requestAnimationFrame(() => { api.current?.redraw(); cu.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-100%)' }], { duration: 420, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' }) }) })
      .catch(() => {})
  }

  React.useEffect(() => { if (select != null && select >= 0 && select < items.length && select !== idx) pick(select) }, [select])   // eslint-disable-line react-hooks/exhaustive-deps
  const [touch, setTouch] = React.useState(false)
  React.useEffect(() => { setTouch(window.matchMedia('(pointer: coarse)').matches) }, [])

  return (
    <div ref={scroller} className={embed ? `${s.page} ${s.embed}` : s.page} style={drive ? { overflow: 'hidden', overscrollBehavior: 'auto' } : undefined} data-testid="showcase-scroller">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alfa+Slab+One&family=Archivo+Black&family=Playfair+Display:wght@400;500&display=swap" />
      <div className={s.track} style={{ height: `calc(${CYCLES * T_END * VH_PER_S}vh + 100vh)` }}>
        <div className={s.stage}>
          <div ref={poster} className={`${s.poster} ${s.back} ${embed ? s.fill : ''}`}>
            <div ref={reg('base')} className={s.layer} style={{ background: P.c.paper }} />
            <div ref={reg('red1')} className={s.layer} />
            <div ref={reg('big1')} className={`${s.layer} ${s.slab}`}><div className={s.bigF1} style={{ color: P.c.light, fontSize: fit(P.code, 34) }}>{P.code}</div></div>
            <div ref={reg('white1')} className={s.layer} style={{ background: P.c.paper }}><div className={`${s.tag} ${s.wide}`} style={{ color: P.c.main }}>{P.maker}</div></div>
            <div ref={reg('typeB')} className={`${s.layer} ${s.slab}`}><div className={s.typeB} style={{ fontSize: fit(P.code, 33) }} ref={reg('typeBtext')} /></div>
            <div ref={reg('red2')} className={s.layer} style={{ background: P.c.main }} />
            <div ref={reg('stack')} className={`${s.layer} ${s.slab}`}><div className={s.stack} style={{ color: P.c.stack, fontSize: `calc(${Math.min(23, 23 * 6 / P.maker.length)} * var(--u))` }}><div>{P.maker}</div><div>{P.maker}</div><div>{P.maker}</div></div></div>
            <div ref={reg('black1')} className={s.layer} style={{ background: P.c.deep }} />
            <div ref={reg('ghost')} className={`${s.layer} ${s.slab}`}><div className={s.ghost} style={{ WebkitTextStroke: `calc(.5 * var(--u)) ${P.c.barAccent}`, fontSize: fit(P.code, 34) }}>{P.code}</div></div>
            <div ref={reg('split')} className={s.layer} style={{ background: P.c.paper }} />
            <div ref={reg('navy')} className={s.layer} style={{ background: `linear-gradient(180deg, ${P.c.studio[0]} 0%, ${P.c.studio[1]} 52%, color-mix(in srgb, ${P.c.paper} 72%, #000) 64%, ${P.c.paper} 100%)` }} />
            <div ref={reg('serif')} className={`${s.layer} ${s.serif}`}><div className={s.serifBig} ref={reg('serifText')} /></div>
            <div ref={reg('redDiag')} className={s.layer} style={{ background: P.c.main }} />
            <div ref={reg('chev')} className={s.layer}>
              <div className={s.layer} style={{ background: P.c.paper, clipPath: 'polygon(0 58%, 50% 24%, 100% 58%, 100% 100%, 0 100%)' }} />
              <div className={`${s.chevText} ${s.serif}`} style={{ color: P.c.chev }}><div className={s.a}>{P.maker.charAt(0) + P.maker.slice(1).toLowerCase()}</div><div className={`${s.b} ${s.wide}`}>{P.variant}</div></div>
            </div>
            <div ref={reg('red3')} className={s.layer} style={{ background: `radial-gradient(circle at 50% 46%, ${P.c.radial[0]} 0%, ${P.c.radial[1]} 48%, ${P.c.radial[2]} 100%)` }} />
            <div ref={reg('stackH')} className={`${s.layer} ${s.slab}`}><div className={s.stackH} style={{ fontSize: fit(P.code, 30) }}><div>{P.code}</div><div>{P.code}</div><div>{P.code}</div></div></div>
            <div ref={reg('white2')} className={s.layer} style={{ background: P.c.paper }} />
            <div ref={reg('rows')} className={`${s.layer} ${s.slab}`}><div className={s.rows} style={{ color: P.c.accent }}>{[0, 1, 2].map((r) => <div key={r} style={r === 1 ? { marginLeft: 'calc(-20 * var(--u))' } : undefined}>{P.code.repeat(Math.ceil(16 / P.code.length))}</div>)}</div></div>
            <div ref={reg('bars')} className={s.bars}>{[0, 1, 2, 3, 4].map((k) => <i key={k} style={{ background: P.c.paper }} />)}</div>
          </div>
          <div ref={host} className={embed ? `${s.canvas} ${s.canvasWide}` : s.canvas} />
          <div ref={front} className={`${s.poster} ${s.front} ${embed ? s.fill : ''}`}>
            {embed && <div ref={reg('glare')} className={s.glare} />}
            <div ref={reg('para')} className={`${s.para} ${s.sans}`}>{P.para}</div>
            <div ref={reg('specC')} className={`${s.specs} ${s.wide}`}>{P.specA.map(([b, l]) => <div key={l}><b>{b}</b>{l}</div>)}</div>
            <div ref={reg('blocks')} className={s.blocks}><i style={{ width: '22%', background: '#fff' }} /><i style={{ width: '38%', background: P.c.barAccent }} /><i style={{ width: '40%', background: '#fff' }} /></div>
            <div ref={reg('bar')} className={`${s.bar} ${s.wide}`}><span className={s.w}>{P.maker}</span><span className={s.w}>{P.year}</span><span style={{ color: P.c.barAccent }}>{P.code}</span></div>
            <div ref={reg('small')} className={`${s.small} ${s.sans}`}>{P.wake}</div>
            <div ref={reg('specG')} className={`${s.specs} ${s.specsDark} ${s.wide}`}>{P.specB.map(([b, l]) => <div key={l}><b>{b}</b>{l}</div>)}</div>
            <div ref={reg('mark')} className={s.mark} style={{ background: P.c.accent }} />
          </div>
          <div className={`${s.hint} ${s.sans}`} style={{ opacity: moved ? 0 : 1 }} data-testid="showcase-hint" aria-hidden={moved}><span>{touch ? 'Swipe up to explore' : 'Scroll down to explore'}</span><i aria-hidden className={touch ? s.swipe : undefined} /></div>
          <div ref={curtain} className={s.curtain} />
          {onBack && !embed && <button type="button" className={`${s.backBtn} ${s.sans}`} onClick={onBack} data-testid="showcase-back" aria-label="Back to the fleet"><span aria-hidden>←</span> Fleet</button>}
          {!embed && <nav className={`${s.tabs} ${s.sans}`} aria-label="Aircraft" data-own-scroll>
            {items.map((pl, i) => (
              <button key={`${pl.model}|${pl.livery}|${i}`} type="button" className={s.tab} aria-pressed={i === idx} onClick={() => pick(i)} style={i === idx ? { background: pl.c.main, borderColor: pl.c.main, color: '#fff' } : undefined} data-testid={`showcase-tab-${pl.id}`} data-i={i}>
                {pl.logo && <img src={pl.logo} alt="" className={s.tabLogo} />}<b>{pl.tab}</b><span>{pl.airline}</span>
              </button>
            ))}
          </nav>}
        </div>
      </div>
      {status && <div className={s.status}>{status}</div>}
    </div>
  )
}
