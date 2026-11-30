/*
  OpenATC's own visitor analytics, browser side. No cookies, nothing stored in the browser, no third party:
  events go in small batches to /api/beat on our own server (src/lib/analytics/server.ts), which adds the place
  and device and stores them; /stats shows them. Off for automated browsers (Playwright, crawlers), localhost,
  the sandbox (atc_sandbox cookie) and any browser that opened /stats (localStorage atc-notrack=1).

  What a page view records: the page, where the visitor came from (referrer, utm_*), screen and window size,
  language, time zone; the buttons, links and controls they click (their label, never what they type); how far
  down the page they scroll; how long they stay. In the game: the shift they start (airport, seat), each call's
  result (the words only when the call failed, to improve the parser), and every 30 s how far the shift has got.
*/

type Ev = Record<string, unknown> & { t: string };
type SimLike = {
  engine?: { time?: number; stats?: Record<string, unknown> } | null;
  loading?: boolean; icao?: string; seed?: number; position?: string;
  commandTaps?: Set<(cs: string | null, r: { ok?: boolean; code?: string }, who: string, text: string) => void>;
};

const ENDPOINT = '/api/beat';
const CLICKABLE = 'a,button,[role=button],[role=tab],[role=link],[role=menuitem],[role=option],[role=switch],[role=checkbox],input[type=submit],input[type=button],input[type=checkbox],input[type=radio],select,summary,label,[data-track]';
const rid = () => Math.random().toString(36).slice(2, 12);
const cut = (s: string | null | undefined, n = 80) => (s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

let on = false;
let queue: Ev[] = [];
let view = '';           // this page view's id
let path = '';
let viewAt = 0;
let activeMs = 0;
let lastActive = 0;
let maxScroll = 0;
let prevPath = '';
let simHooked: SimLike | null = null;
let shiftKey = '';
let calls = 0;
let callsOk = 0;

function enabled(): boolean {
  try {
    if (typeof window === 'undefined') return false;
    if (location.search.includes('track=1')) return true;                 // tests and checks
    if (navigator.webdriver) return false;
    if (/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(location.hostname)) return false;
    if (document.cookie.includes('atc_sandbox=1')) return false;
    if (localStorage.getItem('atc-notrack') === '1') return false;
  } catch { /* storage blocked: still count */ }
  return true;
}

function push(e: Ev): void {
  if (!on) return;
  queue.push({ ...e, v: view, p: path, ts: Date.now() });
  if (queue.length >= 40) flush(false);
}

function flush(leaving: boolean): void {
  if (!queue.length) return;
  const body = JSON.stringify({ e: queue.splice(0, 50) });
  try {
    if (leaving && navigator.sendBeacon) { navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain' })); return; }
    void fetch(ENDPOINT, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true }).catch(() => {});
  } catch { /* never let analytics break the page */ }
}

function scrollDepth(): number {
  const d = document.documentElement;
  const h = Math.max(d.scrollHeight, document.body?.scrollHeight ?? 0);
  if (h <= innerHeight + 4) return 100;
  return Math.min(100, Math.round(((scrollY + innerHeight) / h) * 100));
}

let tickAt = 0;
/** Time counts as active while the tab is visible and the visitor did something in the last 30 s. */
function tick(): void {
  const now = Date.now();
  if (document.visibilityState === 'visible' && now - lastActive < 30_000) activeMs += Math.min(now - tickAt, 5_000);
  tickAt = now;
}

function leave(): void {
  if (!view) return;
  tick();
  push({ t: 'leave', dur: Date.now() - viewAt, act: Math.round(activeMs), sc: Math.max(maxScroll, scrollDepth()) });
}

/** A new page (first load or a client-side route change). */
export function trackView(nextPath: string): void {
  if (!on) return;
  if (nextPath === path && view) return;
  leave();
  prevPath = path;
  path = nextPath; view = rid(); viewAt = Date.now(); activeMs = 0; lastActive = viewAt; maxScroll = 0;
  tickAt = viewAt;
  const q = new URLSearchParams(location.search);
  const utm: Record<string, string> = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'ref', 'source']) { const v = q.get(k); if (v) utm[k] = cut(v, 60); }
  let ref = '';
  if (!prevPath) { try { const r = document.referrer ? new URL(document.referrer) : null; if (r && r.host !== location.host) ref = cut(r.host + r.pathname, 120); } catch { /* bad referrer */ } }
  push({
    t: 'view', ref, from: prevPath || undefined, q: Object.keys(utm).length ? utm : undefined,
    icao: q.get('icao') ?? undefined,
    sw: screen.width, sh: screen.height, vw: innerWidth, vh: innerHeight, dpr: Math.round(devicePixelRatio * 100) / 100,
    lang: navigator.language, tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return undefined; } })(),
    touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  });
  flush(false);
}

function labelOf(el: Element): string {
  const h = el as HTMLElement;
  const own = h.dataset?.track || h.getAttribute('aria-label') || '';
  if (own) return cut(own);
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox' || el.type === 'radio') return cut(el.labels?.[0]?.innerText || el.name || el.type) + (el.checked ? ' (on)' : ' (off)');
    return cut(el.value && (el.type === 'submit' || el.type === 'button') ? el.value : el.name || el.placeholder || el.type);
  }
  if (el instanceof HTMLSelectElement) return cut((el.labels?.[0]?.innerText || el.name || 'select') + ': ' + (el.selectedOptions[0]?.text ?? ''));
  const text = cut(h.innerText?.split('\n').find((l) => l.trim()) ?? '');
  if (text) return text;
  return cut(h.title || el.querySelector('img')?.getAttribute('alt') || el.querySelector('svg title')?.textContent || el.tagName.toLowerCase());
}

function onClick(ev: MouseEvent): void {
  lastActive = Date.now();
  const target = ev.target instanceof Element ? ev.target.closest(CLICKABLE) : null;
  if (!target) return;
  const a = target.closest('a');
  let href: string | undefined;
  if (a?.href) { try { const u = new URL(a.href); href = u.host === location.host ? u.pathname + u.search : u.host + u.pathname; } catch { href = undefined; } }
  const d = document.documentElement;
  push({
    t: 'click', l: labelOf(target), tag: target.tagName.toLowerCase(), id: (target as HTMLElement).dataset?.testid || target.id || undefined, href: cut(href, 120) || undefined,
    x: Math.round((ev.pageX / Math.max(1, d.scrollWidth)) * 1000) / 10, y: Math.round((ev.pageY / Math.max(1, d.scrollHeight)) * 1000) / 10,
  });
}

/** The game: a shift starting, each call's result, and (with the 30 s ping) how far the shift has got. */
function watchGame(): Record<string, unknown> | undefined {
  const s = (window as unknown as { __atcSim?: SimLike }).__atcSim;
  if (!s) return undefined;
  if (s !== simHooked && s.commandTaps) {
    simHooked = s;
    s.commandTaps.add((cs, r, who, text) => {
      if (who !== 'ATC') return;
      calls++; if (r?.ok) callsOk++;
      push({ t: 'cmd', ok: !!r?.ok, code: r?.ok ? undefined : cut(r?.code, 30), text: r?.ok ? undefined : cut(text, 80), n: calls });
    });
  }
  const e = s.engine;
  if (!e || s.loading) return undefined;
  const key = `${s.icao}|${s.seed}`;
  if (key !== shiftKey) { shiftKey = key; calls = 0; callsOk = 0; push({ t: 'shift', icao: s.icao, pos: s.position }); }
  const st = e.stats ?? {};
  const num = (k: string) => (typeof st[k] === 'number' ? Math.round(st[k] as number) : undefined);
  const inc = st.incidents && typeof st.incidents === 'object' ? Object.values(st.incidents as Record<string, number>).reduce((a, b) => a + (Number(b) || 0), 0) : undefined;
  return { icao: s.icao, pos: s.position, st: Math.round(e.time ?? 0), pts: num('points'), dep: num('departures'), arr: num('arrivals'), inc, calls, ok: callsOk };
}

export function startAnalytics(firstPath: string): void {
  if (on || !enabled()) return;
  on = true;
  trackView(firstPath);
  addEventListener('click', onClick, { capture: true, passive: true });
  for (const k of ['keydown', 'pointermove', 'touchstart', 'wheel'] as const) addEventListener(k, () => { lastActive = Date.now(); }, { capture: true, passive: true });
  addEventListener('scroll', () => { lastActive = Date.now(); maxScroll = Math.max(maxScroll, scrollDepth()); }, { passive: true });
  setInterval(() => { tick(); watchGame(); }, 2_000);
  setInterval(() => { if (document.visibilityState === 'visible') { tick(); push({ t: 'ping', g: watchGame(), act: Math.round(activeMs), sc: Math.max(maxScroll, scrollDepth()) }); } flush(false); }, 30_000);
  setInterval(() => flush(false), 5_000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { tick(); push({ t: 'hide', act: Math.round(activeMs), sc: Math.max(maxScroll, scrollDepth()) }); flush(true); } });
  addEventListener('pagehide', () => { leave(); flush(true); });
}
