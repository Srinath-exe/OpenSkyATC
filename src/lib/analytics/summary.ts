/* Turns stored analytics rows (server.ts) into what /stats shows. Pure, so it can be tested on its own. */
import type { Row } from './server';

type Count = { k: string; n: number; u: number };
const top = (m: Map<string, Set<string> | number>, uniq: Map<string, Set<string>> | null, n = 20): Count[] =>
  [...m.entries()].map(([k, v]) => ({ k, n: typeof v === 'number' ? v : v.size, u: uniq?.get(k)?.size ?? (typeof v === 'number' ? 0 : v.size) }))
    .sort((a, b) => b.n - a.n || b.u - a.u).slice(0, n);
function bump(m: Map<string, number>, k: string | undefined, by = 1) { if (k) m.set(k, (m.get(k) ?? 0) + by); }
function addTo(m: Map<string, Set<string>>, k: string | undefined, v: string) { if (!k) return; let s = m.get(k); if (!s) m.set(k, (s = new Set())); s.add(v); }

export const FUNNEL = ['Visited the site', 'Opened the game', 'Started a shift', 'Made a call', 'Made 5 calls', 'Played 10 minutes'] as const;
const GAME_PAGE = /^\/(play|learn|start|atc|game\/play)/;

export type Visitor = {
  vis: string; first: string; last: string; views: number; clicks: number; pages: string[]; place: string; cc?: string; dev?: string; br?: string; os?: string;
  ref?: string; step: number; shifts: number; calls: number; maxSim: number; airports: string[]; activeS: number;
};

export function summarize(rows: Row[], opts: { now?: number; liveMs?: number } = {}) {
  const now = opts.now ?? Date.now();
  const liveMs = opts.liveMs ?? 5 * 60_000;
  const byDay = new Map<string, { vis: Set<string>; views: number; shifts: number; calls: number }>();
  const pageViews = new Map<string, number>(); const pageVis = new Map<string, Set<string>>();
  const pageTime = new Map<string, { s: number; n: number }>();
  const pageScroll = new Map<string, number[]>();
  const clicks = new Map<string, number>(); const clickVis = new Map<string, Set<string>>();
  const refs = new Map<string, Set<string>>(); const utm = new Map<string, Set<string>>();
  const countries = new Map<string, Set<string>>(); const cities = new Map<string, Set<string>>();
  const devs = new Map<string, Set<string>>(); const brs = new Map<string, Set<string>>(); const oss = new Map<string, Set<string>>(); const screens = new Map<string, Set<string>>(); const langs = new Map<string, Set<string>>();
  const airports = new Map<string, number>(); const seats = new Map<string, number>(); const failed = new Map<string, number>(); const failCodes = new Map<string, number>();
  let callsOk = 0; let callsAll = 0; let bestPts = 0;
  const visitors = new Map<string, Visitor>();
  const viewTime = new Map<string, { p: string; act: number; sc: number; vis: string }>();

  for (const r of rows) {
    const day = r.at.slice(0, 10);
    let d = byDay.get(day); if (!d) byDay.set(day, (d = { vis: new Set(), views: 0, shifts: 0, calls: 0 }));
    d.vis.add(r.vis);
    let v = visitors.get(r.vis);
    if (!v) visitors.set(r.vis, (v = { vis: r.vis, first: r.at, last: r.at, views: 0, clicks: 0, pages: [], place: '', step: 1, shifts: 0, calls: 0, maxSim: 0, airports: [], activeS: 0 }));
    if (r.at < v.first) v.first = r.at; if (r.at > v.last) v.last = r.at;
    if (GAME_PAGE.test(r.p)) v.step = Math.max(v.step, 2);
    switch (r.t) {
      case 'view': {
        d.views++; v.views++; if (v.pages[v.pages.length - 1] !== r.p) v.pages.push(r.p);
        bump(pageViews, r.p); addTo(pageVis, r.p, r.vis);
        const place = [r.city, r.region, r.country].filter(Boolean).join(', ');
        if (place && !v.place) { v.place = place; v.cc = r.cc as string; }
        if (!v.dev) { v.dev = r.dev as string; v.br = r.br as string; v.os = r.os as string; }
        if (r.ref && !v.ref) v.ref = r.ref as string;
        if (r.ref) addTo(refs, String(r.ref).split('/')[0].replace(/^www\./, ''), r.vis);
        const q = r.q as Record<string, string> | undefined;
        const src = q?.utm_source || q?.ref || q?.source; if (src) addTo(utm, [src, q?.utm_medium, q?.utm_campaign].filter(Boolean).join(' / '), r.vis);
        if (r.country) addTo(countries, r.country as string, r.vis);
        if (r.city) addTo(cities, `${r.city}, ${r.cc ?? ''}`, r.vis);
        addTo(devs, r.dev as string, r.vis); addTo(brs, r.br as string, r.vis); addTo(oss, r.os as string, r.vis);
        if (r.vw) addTo(screens, `${r.vw}×${r.vh}`, r.vis);
        if (r.lang) addTo(langs, r.lang as string, r.vis);
        break;
      }
      case 'click': {
        v.clicks++;
        const k = `${r.p}\u0000${r.l ?? r.tag}`; bump(clicks, k); addTo(clickVis, k, r.vis);
        break;
      }
      case 'leave': case 'hide': {
        const cur = viewTime.get(r.v);
        viewTime.set(r.v, { p: r.p, vis: r.vis, act: Math.max(cur?.act ?? 0, Number(r.act) || 0), sc: Math.max(cur?.sc ?? 0, Number(r.sc) || 0) });
        break;
      }
      case 'ping': {
        const cur = viewTime.get(r.v);
        viewTime.set(r.v, { p: r.p, vis: r.vis, act: Math.max(cur?.act ?? 0, Number(r.act) || 0), sc: Math.max(cur?.sc ?? 0, Number(r.sc) || 0) });
        const gm = r.g as Record<string, number> | undefined;
        if (gm?.st) { v.maxSim = Math.max(v.maxSim, gm.st); if (gm.st >= 600) v.step = Math.max(v.step, 6); bestPts = Math.max(bestPts, gm.pts ?? 0); }
        break;
      }
      case 'shift': {
        d.shifts++; v.shifts++; v.step = Math.max(v.step, 3);
        bump(airports, r.icao as string); bump(seats, r.pos as string);
        if (r.icao && !v.airports.includes(r.icao as string)) v.airports.push(r.icao as string);
        break;
      }
      case 'cmd': {
        d.calls++; v.calls++; callsAll++; if (r.ok) callsOk++;
        v.step = Math.max(v.step, v.calls >= 5 ? 5 : 4);
        if (!r.ok) { bump(failCodes, r.code as string); bump(failed, r.text as string); }
        break;
      }
    }
  }
  for (const t of viewTime.values()) {
    const pt = pageTime.get(t.p) ?? { s: 0, n: 0 }; pt.s += t.act / 1000; pt.n++; pageTime.set(t.p, pt);
    let sc = pageScroll.get(t.p); if (!sc) pageScroll.set(t.p, (sc = [])); sc.push(t.sc);
    const vv = visitors.get(t.vis); if (vv) vv.activeS += t.act / 1000;
  }

  const vis = [...visitors.values()];
  const funnel = FUNNEL.map((label, i) => ({ label, n: vis.filter((x) => x.step >= i + 1).length }));
  const live = rows.filter((r) => now - Date.parse(r.at) < liveMs);
  const liveVis = new Map<string, { vis: string; p: string; at: string; g?: unknown }>();
  for (const r of live) { const cur = liveVis.get(r.vis); liveVis.set(r.vis, { vis: r.vis, p: r.p, at: r.at, g: (r.t === 'ping' && r.g) || cur?.g }); }

  const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, x]) => ({ day, visitors: x.vis.size, views: x.views, shifts: x.shifts, calls: x.calls }));
  const pages = top(pageViews, pageVis, 30).map((c) => {
    const t = pageTime.get(c.k); const sc = pageScroll.get(c.k) ?? [];
    const share = (p: number) => (sc.length ? Math.round((sc.filter((s) => s >= p).length / sc.length) * 100) : null);
    return { ...c, avgS: t && t.n ? Math.round(t.s / t.n) : null, s25: share(25), s50: share(50), s75: share(75), s100: share(95) };
  });
  const clickList = top(clicks, clickVis, 60).map((c) => { const [p, l] = c.k.split('\u0000'); return { p, l, n: c.n, u: c.u }; });
  const totalActive = vis.reduce((a, x) => a + x.activeS, 0);

  return {
    totals: {
      visitors: vis.length, views: vis.reduce((a, x) => a + x.views, 0), clicks: vis.reduce((a, x) => a + x.clicks, 0),
      avgActiveS: vis.length ? Math.round(totalActive / vis.length) : 0, bounce: vis.length ? Math.round((vis.filter((x) => x.views <= 1 && x.clicks === 0).length / vis.length) * 100) : 0,
      shifts: vis.reduce((a, x) => a + x.shifts, 0), calls: callsAll, callsOkPct: callsAll ? Math.round((callsOk / callsAll) * 100) : null, bestPts, live: liveVis.size,
    },
    days, funnel, pages, clicks: clickList,
    sources: top(refs, null, 20), campaigns: top(utm, null, 20),
    countries: top(countries, null, 30), cities: top(cities, null, 30),
    devices: top(devs, null), browsers: top(brs, null), os: top(oss, null), screens: top(screens, null, 12), languages: top(langs, null, 12),
    game: { airports: top(airports, null), seats: top(seats, null), failCodes: top(failCodes, null, 12), failed: top(failed, null, 25) },
    live: [...liveVis.values()].sort((a, b) => b.at.localeCompare(a.at)).map((l) => ({ ...l, ...pick(visitors.get(l.vis)) })),
    visitors: vis.sort((a, b) => b.last.localeCompare(a.last)).slice(0, 200).map((x) => ({ ...x, activeS: Math.round(x.activeS) })),
  };
}
function pick(v?: Visitor) { return v ? { place: v.place, cc: v.cc, dev: v.dev, br: v.br, os: v.os, ref: v.ref } : {}; }

/** Everything one visitor did, in order. */
export function journey(rows: Row[], vis: string) {
  return rows.filter((r) => r.vis === vis).sort((a, b) => a.at.localeCompare(b.at)).slice(0, 2000);
}
