/*
  OpenATC's own visitor analytics, server side (the browser half is client.ts).
  Storage: one JSON line per event in <ANALYTICS_DIR>/<YYYY-MM-DD>.jsonl (default data/analytics of the checkout).
  No IP address is stored: a visitor is sha256(day salt + IP + browser), so one person on one day is one visitor,
  and the salt file is deleted after two days so nobody (us included) can link days or work back to the IP.
  The IP is looked up once in the DB-IP City Lite database (data/geo/dbip-city-lite.mmdb, CC BY 4.0, monthly from
  download.db-ip.com) for the country, region and city.
*/
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, promises as fs } from 'node:fs';
import path from 'node:path';
import { Reader, type CityResponse } from 'mmdb-lib';

export type Row = Record<string, unknown> & { at: string; vis: string; v: string; p: string; t: string };

function checkoutDir(): string {
  const cwd = process.cwd();
  return cwd.endsWith(path.join('.next', 'standalone')) ? path.join(cwd, '..', '..') : cwd;
}
export const analyticsDir = () => process.env.ANALYTICS_DIR || path.join(checkoutDir(), 'data', 'analytics');
const geoFile = () => process.env.GEO_DB || path.join(checkoutDir(), 'data', 'geo', 'dbip-city-lite.mmdb');
export const statsPasswordFile = () => path.join(checkoutDir(), 'data', 'stats-password');

// ── place ────────────────────────────────────────────────────────────────────
type GeoRec = CityResponse;
const g = globalThis as unknown as { __atcGeo?: Reader<GeoRec> | null; __atcSalt?: Map<string, string> };
function geo(ip: string): { cc?: string; country?: string; region?: string; city?: string } {
  if (g.__atcGeo === undefined) {
    try { g.__atcGeo = existsSync(geoFile()) ? new Reader<GeoRec>(readFileSync(geoFile())) : null; } catch { g.__atcGeo = null; }
  }
  if (!g.__atcGeo || !ip || ip === 'local') return {};
  try {
    const r = g.__atcGeo.get(ip);
    return r ? { cc: r.country?.iso_code, country: r.country?.names?.en, region: r.subdivisions?.[0]?.names?.en, city: r.city?.names?.en } : {};
  } catch { return {}; }
}

// ── device ───────────────────────────────────────────────────────────────────
export const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|curl|wget|python|go-http|java\/|axios|node-fetch|phantom|selenium|playwright|puppeteer/i;
export function device(ua: string): { dev: string; br: string; os: string } {
  const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /CrOS/.test(ua) ? 'ChromeOS' : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Other';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox'
    : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  const dev = /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? 'Tablet' : /Mobi|iPhone|iPod|Android/.test(ua) ? 'Phone' : 'Desktop';
  return { dev, br, os };
}

// ── visitor id ───────────────────────────────────────────────────────────────
async function salt(day: string): Promise<string> {
  const m = (g.__atcSalt ??= new Map());
  const have = m.get(day); if (have) return have;
  const dir = analyticsDir(); await fs.mkdir(dir, { recursive: true });
  const f = path.join(dir, `.salt-${day}`);
  let s: string;
  try { s = (await fs.readFile(f, 'utf8')).trim(); } catch { s = randomBytes(16).toString('hex'); await fs.writeFile(f, s, { mode: 0o600 }); }
  m.set(day, s);
  for (const name of await fs.readdir(dir)) {               // forget old salts: days can no longer be linked
    const d = name.startsWith('.salt-') ? name.slice(6) : null;
    if (d && Date.parse(day) - Date.parse(d) > 2 * 86400_000) { await fs.rm(path.join(dir, name), { force: true }); m.delete(d); }
    const f2 = /^(\d{4}-\d{2}-\d{2})\.jsonl$/.exec(name);           // kept 13 months (the privacy page says so)
    if (f2 && Date.parse(day) - Date.parse(f2[1]) > 396 * 86400_000) await fs.rm(path.join(dir, name), { force: true });
  }
  return s;
}

// ── ingest ───────────────────────────────────────────────────────────────────
const TYPES = new Set(['view', 'click', 'leave', 'hide', 'ping', 'cmd', 'shift']);
const str = (x: unknown, n: number) => (typeof x === 'string' ? x.slice(0, n) : undefined);
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 100) / 100 : undefined);
const bool = (x: unknown) => (typeof x === 'boolean' ? x : undefined);
function clean(e: Record<string, unknown>): Record<string, unknown> | null {
  const t = str(e.t, 10); if (!t || !TYPES.has(t)) return null;
  const base = { t, v: str(e.v, 16) ?? '', p: str(e.p, 160) ?? '' };
  switch (t) {
    case 'view': {
      const q = e.q && typeof e.q === 'object' ? Object.fromEntries(Object.entries(e.q as Record<string, unknown>).slice(0, 6).map(([k, v]) => [k.slice(0, 20), str(v, 60)])) : undefined;
      return { ...base, ref: str(e.ref, 160) || undefined, from: str(e.from, 160), q, icao: str(e.icao, 6), sw: num(e.sw), sh: num(e.sh), vw: num(e.vw), vh: num(e.vh), dpr: num(e.dpr), lang: str(e.lang, 20), tz: str(e.tz, 40), touch: bool(e.touch) };
    }
    case 'click': return { ...base, l: str(e.l, 80), tag: str(e.tag, 12), id: str(e.id, 60), href: str(e.href, 160), x: num(e.x), y: num(e.y) };
    case 'leave': case 'hide': return { ...base, dur: num(e.dur), act: num(e.act), sc: num(e.sc) };
    case 'ping': {
      const gm = e.g && typeof e.g === 'object' ? e.g as Record<string, unknown> : null;
      return { ...base, act: num(e.act), sc: num(e.sc), g: gm ? { icao: str(gm.icao, 6), pos: str(gm.pos, 10), st: num(gm.st), pts: num(gm.pts), dep: num(gm.dep), arr: num(gm.arr), inc: num(gm.inc), calls: num(gm.calls), ok: num(gm.ok) } : undefined };
    }
    case 'cmd': return { ...base, ok: bool(e.ok), code: str(e.code, 30), text: str(e.text, 80), n: num(e.n) };
    case 'shift': return { ...base, icao: str(e.icao, 6), pos: str(e.pos, 10) };
  }
  return null;
}

/** Stores one batch from a browser. Returns how many events were kept. */
export async function ingest(events: unknown[], ip: string, ua: string): Promise<number> {
  if (!ua || BOT.test(ua)) return 0;
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const vis = createHash('sha256').update(`${await salt(day)}|${ip}|${ua}`).digest('hex').slice(0, 12);
  let place: ReturnType<typeof geo> | null = null; let dev: ReturnType<typeof device> | null = null;
  const lines: string[] = [];
  for (const raw of events.slice(0, 50)) {
    if (!raw || typeof raw !== 'object') continue;
    const e = clean(raw as Record<string, unknown>); if (!e) continue;
    const ts = num((raw as Record<string, unknown>).ts);
    const at = ts && Math.abs(ts - now.getTime()) < 10 * 60_000 ? new Date(ts) : now;     // trust the browser's clock only within 10 min
    if (e.t === 'view') { place ??= geo(ip); dev ??= device(ua); Object.assign(e, place, dev); }
    lines.push(JSON.stringify({ at: at.toISOString(), vis, ...e }));
  }
  if (!lines.length) return 0;
  const dir = analyticsDir(); await fs.mkdir(dir, { recursive: true });
  await fs.appendFile(path.join(dir, `${day}.jsonl`), lines.join('\n') + '\n');
  return lines.length;
}

// ── read ─────────────────────────────────────────────────────────────────────
export async function readRows(days: number): Promise<Row[]> {
  const dir = analyticsDir(); const out: Row[] = [];
  const today = Date.now();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today - i * 86400_000).toISOString().slice(0, 10);
    let text: string; try { text = await fs.readFile(path.join(dir, `${d}.jsonl`), 'utf8'); } catch { continue; }
    for (const line of text.split('\n')) { if (!line) continue; try { out.push(JSON.parse(line)); } catch { /* torn line */ } }
  }
  return out;
}
