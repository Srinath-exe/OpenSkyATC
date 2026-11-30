/* What one poster story shows: an aircraft in one livery, its words and its palette. The five hand-made ones come first;
   planeFor() makes the rest from the fleet catalogue (public/fleet/catalog.json, built by scripts/fleet-catalog.mjs):
   the figures from the game's aircraft data and the colours read from the livery's own texture. */

export interface Palette { paper: string; main: string; light: string; stack: string; accent: string; barAccent: string; deep: string; studio: [string, string]; radial: [string, string, string]; rim: number; chev: string }
export interface Plane {
  id: string; tab: string; airline: string; model: string; livery: string; logo?: string
  code: string; maker: string; variant: string; year: string; nick: string; para: string; wake: string
  specA: [string, string][]; specB: [string, string][]
  c: Palette
}

export const PLANES: Plane[] = [
  { id: 'a380', tab: 'A380', airline: 'Emirates', model: 'A380/388', livery: '388-Emirates', code: 'A380', maker: 'AIRBUS', variant: 'A380-800', year: '2007', nick: 'Super\nJumbo.',
    para: 'Two full decks, four engines and an 80-metre wing. The A380 first flew in 2005 and entered service in 2007; the last one was delivered in 2021. On the radio it is the only airliner that calls itself super.',
    wake: 'Wake category super: everything that follows it to the runway keeps extra distance.',
    specA: [['A380', 'Airbus'], ['4', 'Engines'], ['79.8 m', 'Span'], ['72.7 m', 'Length'], ['575 t', 'Max weight']],
    specB: [['15,000 km', 'Range'], ['853', 'Seats, most'], ['2', 'Decks'], ['2005', 'First flight']],
    c: { paper: '#d8be8a', main: '#d71921', light: '#f06b6b', stack: '#141414', accent: '#e0202e', barAccent: '#e0202e', deep: '#0c0c0d', studio: ['#141a33', '#283052'], radial: ['#ff3442', '#c8101c', '#7d0710'], rim: 0xff3040, chev: '#c8101c' } },
  { id: 'b744', tab: '747', airline: 'Lufthansa', model: '747/744', livery: '744-Lufthansa', code: '747', maker: 'BOEING', variant: '747-400', year: '1989', nick: 'Queen of\nthe Skies.',
    para: 'The hump, the upper deck and four engines under a 64-metre wing. The 747-400 first flew in 1988 and entered service in 1989, and for years it was the airliner that crossed oceans.',
    wake: 'Wake category heavy: the aircraft behind it on final keeps at least four to six miles.',
    specA: [['747', 'Boeing'], ['4', 'Engines'], ['64.4 m', 'Span'], ['70.7 m', 'Length'], ['397 t', 'Max weight']],
    specB: [['13,450 km', 'Range'], ['416', 'Seats, typical'], ['2', 'Decks'], ['1988', 'First flight']],
    c: { paper: '#f2b705', main: '#0a1d5c', light: '#5a6fae', stack: '#f6b100', accent: '#0a1d5c', barAccent: '#f6b100', deep: '#07070a', studio: ['#1c1d22', '#3a3c44'], radial: ['#2b4aa8', '#0a1d5c', '#040b26'], rim: 0xf6b100, chev: '#0a1d5c' } },
  { id: 'b77w', tab: '777', airline: 'Cathay Pacific', model: '777/77W', livery: '77W-CathayPacific', code: '777', maker: 'BOEING', variant: '777-300ER', year: '2004', nick: 'Triple\nSeven.',
    para: 'Two of the largest jet engines ever flown on a 65-metre wing. The 777-300ER first flew in 2003 and entered service in 2004, and became the long-haul workhorse of the world.',
    wake: 'Wake category heavy: the aircraft behind it on final keeps at least four to six miles.',
    specA: [['777', 'Boeing'], ['2', 'Engines'], ['64.8 m', 'Span'], ['73.9 m', 'Length'], ['352 t', 'Max weight']],
    specB: [['13,650 km', 'Range'], ['396', 'Seats, typical'], ['1', 'Deck'], ['2003', 'First flight']],
    c: { paper: '#a9b9b7', main: '#006564', light: '#5aa3a0', stack: '#0b2423', accent: '#00504f', barAccent: '#3cc2bc', deep: '#07100f', studio: ['#10201f', '#2a4241'], radial: ['#1a9a95', '#006564', '#003534'], rim: 0x3cc2bc, chev: '#006564' } },
  { id: 'b789', tab: '787', airline: 'Air New Zealand', model: '787/789', livery: '789-AirNewZealand', code: '787', maker: 'BOEING', variant: '787-9', year: '2014', nick: 'Dream-\nliner.',
    para: 'Half of it by weight is carbon composite, and its wings flex upward in flight. The 787-9 first flew in 2013 and entered service in 2014 with Air New Zealand.',
    wake: 'Wake category heavy: the aircraft behind it on final keeps at least four to six miles.',
    specA: [['787', 'Boeing'], ['2', 'Engines'], ['60.1 m', 'Span'], ['62.8 m', 'Length'], ['254 t', 'Max weight']],
    specB: [['14,010 km', 'Range'], ['296', 'Seats, typical'], ['1', 'Deck'], ['2013', 'First flight']],
    c: { paper: '#e7e5e0', main: '#1b1b1d', light: '#6a6a70', stack: '#f3f2ee', accent: '#1b1b1d', barAccent: '#9fa6ad', deep: '#000000', studio: ['#2a2e33', '#4a5058'], radial: ['#4a4d52', '#1b1b1d', '#050506'], rim: 0xbfc7cf, chev: '#1b1b1d' } },
  { id: 'a359', tab: 'A350', airline: 'Qatar Airways', model: 'A350/359', livery: '359-Qatar', code: 'A350', maker: 'AIRBUS', variant: 'A350-900', year: '2015', nick: 'Extra\nWide.',
    para: 'XWB stands for extra wide body. Carbon fuselage, wings that change shape in flight, two engines. The A350-900 first flew in 2013 and entered service in 2015 with Qatar Airways.',
    wake: 'Wake category heavy: the aircraft behind it on final keeps at least four to six miles.',
    specA: [['A350', 'Airbus'], ['2', 'Engines'], ['64.8 m', 'Span'], ['66.8 m', 'Length'], ['283 t', 'Max weight']],
    specB: [['15,000 km', 'Range'], ['325', 'Seats, typical'], ['1', 'Deck'], ['2013', 'First flight']],
    c: { paper: '#bcaeb5', main: '#5c0632', light: '#a05078', stack: '#240112', accent: '#7a0c44', barAccent: '#c45a8c', deep: '#0b0508', studio: ['#1d1820', '#3a3040'], radial: ['#8a1650', '#5c0632', '#2e0218'], rim: 0xc45a8c, chev: '#5c0632' } },
]

// ── the catalogue ──
export interface CatModel { key: string; type: string | null; name: string; glb: string; wake: 'L' | 'M' | 'H' | 'S'; body: 'wide' | 'narrow' | 'regional' | 'other'; span: number | null; len: number | null; appr: number | null; engines: number; cargo: boolean }
export interface CatAirline { id: string; icao: string | null; name: string; logo: boolean; n: number }
export interface CatLivery { m: number; id: string; a: string; label: string; cargo: boolean; col: string[] }
export interface Catalog { v: number; models: CatModel[]; airlines: CatAirline[]; liveries: CatLivery[] }
export const logoUrl = (a: CatAirline | undefined) => (a?.logo && a.icao ? `/fleet/logos/${a.icao}.webp` : undefined)

// the year each type entered airline service (our aircraft data has no dates)
const YEARS: Record<string, string> = { A388: '2007', B744: '1989', B77W: '2004', B789: '2014', A359: '2015', A35K: '2019', B772: '1995', B77L: '2006', B788: '2011', B78X: '2018', A332: '1998', A333: '1994', A339: '2018', A343: '1994', A346: '2002',
  A319: '1996', A320: '1988', A321: '1994', A20N: '2016', A21N: '2017', B738: '1998', B739: '2001', B38M: '2017', B39M: '2018', B752: '1983', B753: '1999', B763: '1986', B764: '2000', B748: '2012', E190: '2005', E175: '2005', E170: '2004',
  CRJ7: '2001', CRJ9: '2003', DH8D: '2000', AT76: '1989', MD11: '1990', B733: '1984', B734: '1988', B735: '1990', B736: '1998', B737: '1998', BCS1: '2016', BCS3: '2016', MD82: '1981', MD88: '1987' }
const MAKERS = ['McDonnell Douglas', 'De Havilland', 'Bombardier', 'Embraer', 'Airbus', 'Boeing', 'ATR', 'Fokker', 'Sukhoi', 'Ilyushin', 'Tupolev', 'Antonov', 'Comac', 'Cessna', 'Piper', 'Lockheed', 'Saab', 'BAe', 'Dornier']
const WAKE_WORD = { S: 'Super', H: 'Heavy', M: 'Medium', L: 'Light' } as const
const WAKE_LINE = {
  S: 'Wake category super: everything that follows it to the runway keeps extra distance.',
  H: 'Wake category heavy: the aircraft behind it on final keeps at least four to six miles.',
  M: 'Wake category medium: normal spacing behind it on final, and more for a light aircraft.',
  L: 'Wake category light: it keeps extra distance behind anything bigger on final.',
} as const
const BODY_WORD = { wide: 'wide-body', narrow: 'narrow-body', regional: 'regional', other: 'light' } as const
const NUM = ['no', 'one', 'two', 'three', 'four']

// colour helpers
const toHsl = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh *= 60; return [hh < 0 ? hh + 360 : hh, s, l] }
const hsl = (h: number, s: number, l: number) => { s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l)); const k = (n: number) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('') }
/** A palette from a livery's own colours: the strongest as the poster colour, the next as the card behind the aircraft. */
export function paletteOf(cols: string[]): Palette {
  if (!cols.length) return { paper: '#b9bec6', main: '#2f3640', light: '#6b7480', stack: '#e9ecef', accent: '#2f3640', barAccent: '#9aa5b1', deep: '#0b0c0e', studio: ['#16191d', '#30363e'], radial: ['#4b5563', '#2f3640', '#12161b'], rim: 0x9aa5b1, chev: '#2f3640' }
  const [h, s0] = toHsl(cols[0]), s = Math.max(0.5, s0), l = 0.4
  const main = hsl(h, s, l)
  const sec = cols[1] ? toHsl(cols[1]) : null
  const paper = sec ? hsl(sec[0], Math.min(0.62, Math.max(0.3, sec[1])), 0.68) : hsl(h, 0.32, 0.74)
  const bar = hsl(h, Math.max(0.6, s), 0.58)
  return { paper, main, light: hsl(h, s * 0.85, 0.62), stack: '#141414', accent: main, barAccent: bar, deep: '#0c0c0d', studio: [hsl(h, 0.32, 0.08), hsl(h, 0.26, 0.2)], radial: [hsl(h, s, 0.54), main, hsl(h, s, 0.2)], rim: parseInt(bar.slice(1), 16), chev: main }
}

/** The story for one catalogue livery (a hand-made one when there is one). */
export function planeFor(cat: Catalog, li: CatLivery): Plane {
  const own = PLANES.find((p) => p.livery === li.id); if (own) return { ...own, logo: logoUrl(cat.airlines.find((a) => a.id === li.a)) }
  const m = cat.models[li.m], al = cat.airlines.find((a) => a.id === li.a)
  // names come as "Airbus A340-300", but some only as "A340-300" / "B757-200": then the maker is read from the type
  const bare = /^A\d{3}/.test(m.name) ? 'Airbus' : /^B?7\d7/.test(m.name) ? 'Boeing' : null
  const named = MAKERS.find((x) => m.name.toLowerCase().startsWith(x.toLowerCase()))
  const makerFull = named ?? bare ?? m.name.split(/[\s-]/)[0]
  const variant = (named ? m.name.slice(named.length).trim() : bare ? m.name.replace(/^B(?=7)/, '') : m.name.slice(makerFull.length).replace(/^[\s-]+/, '').trim()) || m.name
  const code = (variant.match(/^[A-Z]*\d+/)?.[0] ?? variant.split(/\s/)[0]).slice(0, 5)
  const maker = makerFull.toUpperCase(), makerCap = makerFull
  const airline = al?.id === 'HOUSE' ? 'house' : al?.name ?? li.label
  const hand = PLANES.find((p) => p.model === m.key)
  const span = m.span ? `${m.span} m` : null, len = m.len ? `${m.len} m` : null
  const para = hand?.para ?? `The ${m.name} in ${airline} colours: a ${BODY_WORD[m.body]} jet with ${NUM[m.engines] ?? m.engines} engines${span && len ? `, ${span} across the wing and ${len} long` : ''}.${m.appr ? ` In the game it flies its final approach at about ${m.appr} knots.` : ''}`
  const liveriesOfModel = cat.liveries.filter((x) => x.m === li.m), airlinesOfModel = new Set(liveriesOfModel.map((x) => x.a)).size
  const specA: [string, string][] = [[code, makerCap], [String(m.engines), 'Engines'], ...(span ? [[span, 'Span'] as [string, string]] : []), ...(len ? [[len, 'Length'] as [string, string]] : []), [WAKE_WORD[m.wake], 'Wake']]
  const specB: [string, string][] = [...(m.appr ? [[`${m.appr} kt`, 'Approach'] as [string, string]] : []), [String(liveriesOfModel.length), 'Liveries here'], [String(airlinesOfModel), 'Airlines here'], [BODY_WORD[m.body].replace(/^./, (c) => c.toUpperCase()), 'Body']]
  return {
    id: li.id, tab: code, airline, model: m.key, livery: li.id, logo: logoUrl(al), code, maker, variant, year: (m.type && YEARS[m.type]) ?? '',
    nick: hand?.nick ?? `${makerCap}\n${variant}.`, para, wake: WAKE_LINE[m.wake], specA: specA.slice(0, 5), specB,
    c: paletteOf(li.col),
  }
}
