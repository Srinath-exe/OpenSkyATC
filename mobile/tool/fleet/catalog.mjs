// The phone's fleet screen data: for every baked GLB the app ships (assets/fleet/map.json), its model, airline and
// livery from the site's fleet catalogue (public/fleet/catalog.json, scripts/fleet-catalog.mjs), plus the logos of
// those airlines (public/fleet/logos). Writes assets/fleet/catalog.json and assets/fleet/logos/. Run after the fleet bake:
//   node mobile/tool/fleet/catalog.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const cat = JSON.parse(fs.readFileSync(path.join(root, 'public/fleet/catalog.json'), 'utf8'));
const map = JSON.parse(fs.readFileSync(path.join(root, 'mobile/assets/fleet/map.json'), 'utf8'));
const files = [...new Set([...Object.values(map.pairs), ...Object.values(map.types)])].sort();
const byGlb = new Map(cat.models.map((m, i) => [m.glb, i]));
const air = new Map(cat.airlines.map((a) => [a.id, a]));
const airByIcao = new Map(cat.airlines.filter((a) => a.icao).map((a) => [a.icao, a]));
const liv = new Map(cat.liveries.map((l) => [`${l.m}|${l.id.toLowerCase()}`, l]));
// the airline a file is flown for in the game (map.json pairs: TYPE|ICAO -> file)
const flownBy = new Map(); for (const [k, f] of Object.entries(map.pairs)) if (!flownBy.has(f)) flownBy.set(f, k.split('|')[1]);
const typeOf = new Map(); for (const [k, f] of Object.entries(map.pairs)) if (!typeOf.has(f)) typeOf.set(f, k.split('|')[0]);
for (const [t, f] of Object.entries(map.types)) if (!typeOf.has(f)) typeOf.set(f, t);

const out = [], logos = new Set();
let unknown = 0;
for (const f of files) {
  const [base, lv = ''] = f.replace(/\.glb$/, '').split('__');
  const mi = byGlb.get(`${base}.glb`), model = mi == null ? null : cat.models[mi];
  const l = mi == null ? null : (liv.get(`${mi}|${lv.toLowerCase()}`) ?? (lv ? null : [...liv.values()].find((x) => x.m === mi && x.a === 'HOUSE')));
  const icao = flownBy.get(f) ?? null;
  const a = (icao && airByIcao.get(icao)) ?? (l ? air.get(l.a) : null);
  if (!model) unknown++;
  if (a?.logo && a.icao) logos.add(a.icao);
  out.push({
    f, t: typeOf.get(f) ?? model?.type ?? null, m: model?.name || base.split('_').slice(1).join(' '),
    a: a && a.id !== 'HOUSE' ? a.name : null, i: a?.icao ?? null, logo: !!(a?.logo && a.icao),
    w: model?.wake ?? null, e: model?.engines ?? null, b: model?.body ?? null, c: !!(model?.cargo || l?.cargo), col: l?.col ?? [],
  });
}
const dir = path.join(root, 'mobile/assets/fleet/logos');
fs.mkdirSync(dir, { recursive: true });
for (const i of logos) fs.copyFileSync(path.join(root, 'public/fleet/logos', `${i}.webp`), path.join(dir, `${i}.webp`));
fs.writeFileSync(path.join(root, 'mobile/assets/fleet/catalog.json'), JSON.stringify({ v: 1, total: { models: cat.models.length, liveries: cat.liveries.length, airlines: cat.airlines.length }, planes: out }));
console.log(`${out.length} planes, ${out.filter((p) => p.a).length} with an airline, ${logos.size} logos, ${unknown} without a catalogue model`);
