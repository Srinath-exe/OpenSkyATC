// Builds public/fleet/catalog.json (+ public/fleet/logos/<ICAO>.webp) for the /fleet screen:
// every model and livery of the textured fleet, grouped by airline, with the airline's code and logo,
// the livery's own colours (read from its texture) and the type's figures from the game's aircraft data.
// Inputs: public/models/fleet/index.json, src/lib/sim/aircraftDB.ts, src/components/atc/WorldMap/fleet.ts,
// .tmp/fleetdata/airlines.dat (OpenFlights), .tmp/fleetdata/fa_logos.txt (Jxck-S/airline-logos, flightaware_logos).
// Run: node scripts/fleet-catalog.mjs   (add --no-logos to skip downloading)
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const sharp = require('sharp')
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..')
const P = (...a) => path.join(ROOT, ...a)
const OUT = P('public/fleet'), LOGOS = P('public/fleet/logos')
fs.mkdirSync(LOGOS, { recursive: true })
const ix = JSON.parse(fs.readFileSync(P('public/models/fleet/index.json'), 'utf8'))

// ── the game's aircraft data (icaoCode, modelName, weightClass, wingspan, length, approach speed) ──
const db = {}
for (const m of fs.readFileSync(P('src/lib/sim/aircraftDB.ts'), 'utf8').matchAll(/def\(\{ icaoCode: '(\w+)', modelName: '([^']+)', weightClass: '(\w)', wingspanMeters: ([\d.]+), lengthMeters: ([\d.]+)[^\n]*?approachSpeed: (\d+)/g))
  db[m[1]] = { code: m[1], name: m[2], wake: m[3], span: +m[4], len: +m[5], appr: +m[6] }
// our type for each 3D file: the first type that lists it first, else any type that lists it
const ft = fs.readFileSync(P('src/components/atc/WorldMap/fleet.ts'), 'utf8')
const types = [...ft.matchAll(/(\w+): \{ keys: \[([^\]]+)\] \}/g)].map((m) => [m[1], [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1])])
const typeOf = (key) => (types.find(([, k]) => k[0] === key) ?? types.find(([, k]) => k.includes(key)))?.[0] ?? null
const aliases = {}
for (const m of ft.matchAll(/(\b[A-Z]{3}): \[([^\]]+)\]/g)) aliases[m[1]] = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1])

// ── airlines: OpenFlights names → ICAO; our own aliases; a few hand matches for short livery names ──
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '')
const OF = fs.readFileSync(P('.tmp/fleetdata/airlines.dat'), 'utf8').split('\n').map((l) => l.match(/"((?:[^"]|"")*)"|\\N|[^,]+/g)).filter(Boolean)
  .map((f) => ({ name: (f[1] ?? '').replace(/"/g, ''), icao: (f[4] ?? '').replace(/"/g, ''), country: (f[6] ?? '').replace(/"/g, ''), active: (f[7] ?? '').includes('Y') }))
  .filter((a) => /^[A-Z]{3}$/.test(a.icao))
const byName = new Map()
for (const a of OF) { const k = norm(a.name); const o = byName.get(k); if (!o || (a.active && !o.active)) byName.set(k, a) }
const nameOfIcao = new Map(); for (const a of OF) if (!nameOfIcao.has(a.icao) || a.active) nameOfIcao.set(a.icao, a.name)
const HAND = { delta: 'DAL', american: 'AAL', americanairlines: 'AAL', united: 'UAL', unitedairlines: 'UAL', thai: 'THA', tap: 'TAP', lot: 'LOT', ana: 'ANA', korean: 'KAL', koreanair: 'KAL',
  asiana: 'AAR', saudia: 'SVA', qatar: 'QTR', emirates: 'UAE', elal: 'ELY', jal: 'JAL', egyptair: 'MSR', airindia: 'AIC', azerbaijan: 'AHY', royalairmaroc: 'RAM', iraqiairways: 'IAW',
  scandinavianairlines: 'SAS', sas: 'SAS', usairways: 'USA', alitalia: 'AZA', latam: 'LAN', cathaypacific: 'CPA', cathay: 'CPA', airnewzealand: 'ANZ', aeroflot: 'AFL', etihad: 'ETD',
  chinasouthern: 'CSN', britishairways: 'BAW', lufthansa: 'DLH', aircanada: 'ACA', airchina: 'CCA', klm: 'KLM', airfrance: 'AFR', qantas: 'QFA', alaskaairlines: 'ASA', alaska: 'ASA',
  finnair: 'FIN', iberia: 'IBE', royaljordanian: 'RJA', singapore: 'SIA', singaporeairlines: 'SIA', virginatlantic: 'VIR', virgin: 'VIR', turkishairlines: 'THY', turkish: 'THY',
  swiss: 'SWR', southwest: 'SWA', jetblue: 'JBU', fedex: 'FDX', ups: 'UPS', dhl: 'DHK', flydubai: 'FDB', ryanair: 'RYR', easyjet: 'EZY', aerlingus: 'EIN', icelandair: 'ICE',
  chinaeastern: 'CES', hainan: 'CHH', evaair: 'EVA', eva: 'EVA', garuda: 'GIA', malaysia: 'MAS', malaysiaairlines: 'MAS', philippine: 'PAL', philippineairlines: 'PAL', vietnamairlines: 'HVN',
  airasia: 'AXM', jetstar: 'JST', tigerairways: 'TGW', peach: 'APJ', airberlin: 'BER', austrian: 'AUA', brussels: 'BEL', brusselsairlines: 'BEL', aegean: 'AEE', airbaltic: 'BTI',
  ukraine: 'AUI', transaero: 'TSO', pobeda: 'PBD', s7: 'SBI', aeromexico: 'AMX', avianca: 'AVA', copa: 'CMP', gol: 'GLO', azul: 'AZU', azulbrazilianairlines: 'AZU', westjet: 'WJA',
  airtran: 'TRS', continental: 'COA', northwest: 'NWA', hawaiian: 'HAL', frontier: 'FFT', spirit: 'NKS', ethiopian: 'ETH', kenyaairways: 'KQA', southafrican: 'SAA', omanair: 'OMA',
  gulfair: 'GFA', kuwaitairways: 'KAC', srilankan: 'ALK', biman: 'BBC', pia: 'PIA', airastana: 'KZR', uzbekistanairways: 'UZB', chinaairlines: 'CAL', starlux: 'SJX', tuifly: 'TUI',
  transavia: 'TRA', sunexpress: 'SXS', anadolujet: 'THY', smartwings: 'TVS', martinair: 'MPH', cargolux: 'CLX', airhongkong: 'AHK', airtahitinui: 'THT', fijiairways: 'FJI', airmauritius: 'MAU',
  belavia: 'BRU', britishmidland: 'BMA', hop: 'HOP', siberian: 'SBI', jet2: 'EXS', norwegian: 'NAX', rossiya: 'SDM', rwandair: 'RWD', utair: 'UTA', arkiaisraeliairlines: 'AIZ', arkia: 'AIZ',
  corsair: 'CRL', windroseairlines: 'WRF', windrose: 'WRF', aircaledonie: 'TPC', aircalin: 'ACI', aircorsica: 'CCM', cebu: 'CEB', cebupacific: 'CEB', israirairlines: 'ISR', israir: 'ISR', mea: 'MEA',
  nordstar: 'TYA', westernglobal: 'WGN', wideroe: 'WIF', wowair: 'WOW', ati: 'ATN' }
for (const [icao, al] of Object.entries(aliases)) for (const a of al) if (a.length > 3 && !HAND[a]) HAND[a] = icao
const resolve = (label) => {
  const k = norm(label); if (!k || /^(default|fallback|house|demo|blank|white|plain)/.test(k)) return null
  if (HAND[k]) return HAND[k]
  const o = byName.get(k) ?? byName.get(k + 'airlines') ?? byName.get(k + 'airways') ?? byName.get(k + 'air'); if (o) return o.icao
  const pre = Object.keys(HAND).filter((h) => h.length >= 4 && k.startsWith(h)).sort((a, b) => b.length - a.length)[0]; return pre ? HAND[pre] : null
}
// "77W-CathayPacific" → "Cathay Pacific"; "Delta-2019" → "Delta"; "ABY-DHL" (an operator prefix) → "DHL"
const label = (n) => {
  let s = n.replace(/^(?=[A-Z]*\d)[A-Z0-9]{2,7}-/, '').replace(/^ABY-/, '').replace(/[-_ ]?\(?(19|20)\d\d\)?$/, '').replace(/[-_](new|old|retro|cargo|express|v\d)$/i, (m) => ' ' + m.slice(1))
  s = s.replace(/[_-]+/g, ' ').replace(/(?<=[a-z])(?=[A-Z])/g, ' ').replace(/\s+/g, ' ').trim()
  return s
}

// ── body class and engines from the type ──
const WIDE = /^(A30|A31|A33|A34|A35|A38|B74|B76|B77|B78|MD11|DC10|IL96|C17|VC25)/, REGIONAL = /^(E1|E7|E9|CRJ|DH8|AT|BCS|SF3|E14|E13|E17|E19)/, GA = /^(C1|PA|F1|F3|F4)/
const engines = (t) => (/^(A34|A38|B74|VC25|C17)/.test(t) ? 4 : /^(MD11|DC10|B72)/.test(t) ? 3 : /^(C17|C1|PA)/.test(t) ? 1 : 2)
const bodyOf = (t, key) => (!t ? (/^(747|777|787|767|A33|A34|A35|A38|M11)/.test(key) ? 'wide' : 'narrow') : GA.test(t) ? 'other' : WIDE.test(t) ? 'wide' : REGIONAL.test(t) ? 'regional' : 'narrow')

// ── a livery's colours: its largest texture, the saturated pixels binned by hue ──
const texDir = P('public/models/fleet/tex')
const hsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; return [h, s, l] }
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
async function colours(tex) {
  const files = Object.values(tex).map((h) => path.join(texDir, h.slice(0, 16) + '.webp')).filter((f) => fs.existsSync(f))
  if (!files.length) return []
  const big = files.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0]
  const { data, info } = await sharp(big).removeAlpha().resize(96, 96, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })
  const bins = Array.from({ length: 24 }, () => ({ w: 0, r: 0, g: 0, b: 0 }))
  for (let i = 0; i < data.length; i += info.channels) { const [h, s, l] = hsl(data[i], data[i + 1], data[i + 2]); if (s < 0.38 || l < 0.12 || l > 0.9) continue; const k = Math.floor(h / 15) % 24, w = s; bins[k].w += w; bins[k].r += data[i] * w; bins[k].g += data[i + 1] * w; bins[k].b += data[i + 2] * w }
  const tot = 96 * 96, out = []
  for (const [k, bn] of bins.map((b, k) => [k, b]).sort((a, b) => b[1].w - a[1].w)) {
    if (bn.w / tot < 0.004) break
    if (out.some((o) => Math.min(Math.abs(o.k - k), 24 - Math.abs(o.k - k)) < 3)) continue
    out.push({ k, c: hex(bn.r / bn.w, bn.g / bn.w, bn.b / bn.w), share: +(bn.w / tot).toFixed(4) }); if (out.length === 3) break
  }
  return out.map((o) => o.c)
}

// ── build ──
const fa = new Set(fs.readFileSync(P('.tmp/fleetdata/fa_logos.txt'), 'utf8').split('\n').map((s) => s.replace(/\.png$/, '').trim()).filter(Boolean))
const airlines = new Map(), models = [], liveries = []
for (const [key, m] of Object.entries(ix.models)) {
  const t = typeOf(key), d = t ? db[t] : null
  const name = d?.name ?? m.description?.split(',')[0]?.trim() ?? key
  const mi = models.length
  models.push({ key, type: t, name, glb: m.glb, wake: d?.wake ?? (bodyOf(t, key) === 'wide' ? 'H' : 'M'), body: bodyOf(t, key), span: d?.span ?? null, len: d?.len ?? null, appr: d?.appr ?? null, engines: t ? engines(t) : (/^(747|A34|A38)/.test(key) ? 4 : 2), cargo: /F$|freight|cargo/i.test(key + ' ' + (m.description ?? '')) })
  for (const [lv, L] of Object.entries(m.liveries)) {
    const lab = label(lv), icao = resolve(lab)
    const aid = icao ?? (/^(default|fallback)/i.test(lab) || !lab ? 'HOUSE' : 'x-' + norm(lab))
    if (!airlines.has(aid)) airlines.set(aid, { id: aid, icao, name: icao ? (nameOfIcao.get(icao) ?? lab) : aid === 'HOUSE' ? 'House colours' : lab, logo: false, n: 0 })
    airlines.get(aid).n++
    liveries.push({ m: mi, id: lv, a: aid, label: lab, tex: L.tex, cargo: /cargo|freight/i.test(lv) })
  }
}
// nicer short names for the big ones (OpenFlights has legal names)
const NICE = { DAL: 'Delta', AAL: 'American', UAL: 'United', BAW: 'British Airways', DLH: 'Lufthansa', AFR: 'Air France', KLM: 'KLM', UAE: 'Emirates', QTR: 'Qatar Airways', ETD: 'Etihad', SIA: 'Singapore Airlines', CPA: 'Cathay Pacific', ANA: 'ANA', JAL: 'Japan Airlines', QFA: 'Qantas', ANZ: 'Air New Zealand', KAL: 'Korean Air', AAR: 'Asiana', THA: 'Thai', SVA: 'Saudia', ELY: 'El Al', MSR: 'EgyptAir', AIC: 'Air India', RAM: 'Royal Air Maroc', SAS: 'SAS', TAP: 'TAP Air Portugal', LOT: 'LOT', AFL: 'Aeroflot', CSN: 'China Southern', CCA: 'Air China', CES: 'China Eastern', ACA: 'Air Canada', ASA: 'Alaska', FIN: 'Finnair', IBE: 'Iberia', RJA: 'Royal Jordanian', VIR: 'Virgin Atlantic', THY: 'Turkish Airlines', SWR: 'Swiss', AZA: 'Alitalia', LAN: 'LATAM', IAW: 'Iraqi Airways', AHY: 'Azerbaijan Airlines', USA: 'US Airways', FDX: 'FedEx', UPS: 'UPS', SWA: 'Southwest', JBU: 'JetBlue', EVA: 'EVA Air', RYR: 'Ryanair', EZY: 'easyJet' }
for (const a of airlines.values()) if (a.icao && NICE[a.icao]) a.name = NICE[a.icao]

// colours: one pass over every livery (a texture shared by liveries is read once)
const memo = new Map(); let done = 0
for (const l of liveries) { const k = JSON.stringify(l.tex); if (!memo.has(k)) memo.set(k, await colours(l.tex).catch(() => [])); l.col = memo.get(k); if (++done % 200 === 0) console.log('colours', done, '/', liveries.length) }

// logos: the airline's FlightAware logo, as a small webp
if (!process.argv.includes('--no-logos')) {
  const want = [...airlines.values()].filter((a) => a.icao && fa.has(a.icao)); let got = 0
  await Promise.all(Array.from({ length: 8 }, async (_, w) => { for (let i = w; i < want.length; i += 8) { const a = want[i], f = path.join(LOGOS, a.icao + '.webp'); if (fs.existsSync(f)) { a.logo = true; got++; continue }
    try { const r = await fetch(`https://raw.githubusercontent.com/Jxck-S/airline-logos/main/flightaware_logos/${a.icao}.png`); if (!r.ok) continue; await sharp(Buffer.from(await r.arrayBuffer())).resize({ height: 96, withoutEnlargement: true }).webp({ quality: 90, alphaQuality: 100 }).toFile(f); a.logo = true; got++ } catch { /* skip */ } } }))
  console.log('logos', got, 'of', want.length, 'matched airlines with a logo in the set')
} else for (const a of airlines.values()) a.logo = !!a.icao && fs.existsSync(path.join(LOGOS, a.icao + '.webp'))

const A = [...airlines.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
fs.writeFileSync(path.join(OUT, 'catalog.json'), JSON.stringify({ v: 1, models, airlines: A, liveries: liveries.map(({ tex, ...l }) => l) }))
console.log('models', models.length, 'liveries', liveries.length, 'airlines', A.length, 'with icao', A.filter((a) => a.icao).length, 'with logo', A.filter((a) => a.logo).length)
console.log('unmatched (top):', A.filter((a) => !a.icao && a.id !== 'HOUSE').slice(0, 40).map((a) => `${a.name}(${a.n})`).join(', '))
