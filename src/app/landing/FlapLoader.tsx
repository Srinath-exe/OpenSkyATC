'use client';
/*
  The landing's loading screen: a split-flap departures board. The top row flips to OPENATC, the status row follows the
  real load (the page's engine writes 0..1 into data-p and marks the root data-ready on its first film frame), then it
  flips to CLEARED TO PLAY and the board lifts away.
  Each cell is a real split flap: the old character's top half falls, the new one's bottom half lands, and characters
  advance in drum order like a mechanical board. Plain DOM + Web Animations (no canvas, no libraries); without
  animate() or with reduced motion the characters just change.
*/
import * as React from 'react';
import s from './flap.module.css';

const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const TOP = 'OPENATC', W2 = 15;
const STATUS = ['LOADING MAP', 'BUILDING FIELD', 'PLACING TRAFFIC', 'TUNING RADIO'];
const DONE = 'CLEARED TO PLAY';
const pad = (t: string, n: number) => { const l = Math.floor((n - t.length) / 2); return (' '.repeat(l) + t).padEnd(n, ' '); };

interface Cell { el: HTMLElement; t: HTMLElement; b: HTMLElement; ft: HTMLElement; fb: HTMLElement; cur: string; goal: string; busy: boolean; next: number }

function CellView() {
  return (
    <span className={s.cell} data-cell>
      <span className={`${s.half} ${s.top}`}><i>&nbsp;</i></span>
      <span className={`${s.half} ${s.bot}`}><i>&nbsp;</i></span>
      <span className={`${s.half} ${s.top} ${s.ft}`}><i>&nbsp;</i></span>
      <span className={`${s.half} ${s.bot} ${s.fb}`}><i>&nbsp;</i></span>
    </span>
  );
}

export function FlapLoader() {
  const host = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const el = host.current!;
    const root = (el.closest('[data-loader-root]') as HTMLElement | null) ?? el.parentElement!;
    let still = false; try { still = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { /* */ }
    const canFlip = !still && typeof (el as HTMLElement).animate === 'function';
    const txt = (h: HTMLElement, c: string) => { (h.firstChild as HTMLElement).textContent = c === ' ' ? ' ' : c; };
    const mk = (n: HTMLElement): Cell => { const [t, b, ft, fb] = Array.from(n.children) as HTMLElement[]; return { el: n, t, b, ft, fb, cur: ' ', goal: ' ', busy: false, next: 0 }; };
    const row1 = (Array.from(el.querySelectorAll('[data-row="1"] [data-cell]')) as HTMLElement[]).map(mk);
    const row2 = (Array.from(el.querySelectorAll('[data-row="2"] [data-cell]')) as HTMLElement[]).map(mk);
    const all = [...row1, ...row2];
    const pctEl = el.querySelector('[data-pct]') as HTMLElement, barEl = el.querySelector('[data-bar]') as HTMLElement;
    const setGoal = (row: Cell[], text: string, t: number) => row.forEach((c, i) => { const g = text[i] ?? ' '; if (c.goal !== g) { c.goal = g; c.next = Math.max(c.next, t + i * 28 + Math.random() * 40); } });

    // one flip: old -> the next character on the drum
    const flip = (c: Cell, fast: boolean) => {
      // a few flips before the goal at most: far-off characters skip ahead (a fast board blurs past them anyway)
      const from = c.cur;
      const n = DRUM.length, fi = DRUM.indexOf(from), gi = DRUM.indexOf(c.goal), dist = ((gi - fi) % n + n) % n;
      const to = DRUM[dist > 5 ? ((gi - 4 - Math.floor(Math.random() * 2)) % n + n) % n : (fi + 1) % n] ?? ' ';
      c.cur = to;
      if (!canFlip) { txt(c.t, to); txt(c.b, to); return; }
      c.busy = true;
      const d = fast ? 38 : 48;
      txt(c.t, to); txt(c.ft, from); txt(c.fb, to);    // static top already shows the new; bottom keeps the old until the flap lands
      const a = c.ft.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: d, easing: 'ease-in' });
      a.onfinish = () => {
        const b = c.fb.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: d, easing: 'cubic-bezier(.3,1.4,.6,1)', fill: 'forwards' });
        b.onfinish = () => { txt(c.b, to); b.cancel(); c.busy = false; };
      };
      c.el.dataset.on = '1'; window.setTimeout(() => { delete c.el.dataset.on; }, d * 2);
    };

    const t0 = performance.now(); let raf = 0, dead = false, readyAt = -1, settledAt = -1, outAt = -1, shownP = 0;
    setGoal(row1, TOP, t0 + 150);
    const frame = (now: number) => {
      if (dead) return;
      const p = Math.max(0, Math.min(1, Number(el.dataset.p || 0)));
      const ready = root.dataset.ready === '1';
      if (ready && readyAt < 0 && now - t0 > 900) { readyAt = now; setGoal(row2, pad(DONE, W2), now + 60); el.dataset.done = '1'; }
      if (readyAt < 0) setGoal(row2, pad(STATUS[Math.min(3, Math.floor(p * 4))], W2), now + 250);
      // the percentage only ever goes up, and eases towards the real value
      const target = readyAt >= 0 ? 1 : Math.min(p, 0.97);
      shownP += (Math.max(shownP, target) - shownP) * 0.12;
      const pc = String(Math.round(shownP * 100));
      if (pctEl.textContent !== pc) pctEl.textContent = pc;
      barEl.style.transform = `scaleX(${shownP.toFixed(4)})`;
      // flips: each cell steps along its drum until it reads its goal
      let moving = false;
      for (const c of all) {
        if (c.cur === c.goal) continue; moving = true;
        if (!c.busy && now >= c.next) { flip(c, readyAt >= 0); c.next = now + (readyAt >= 0 ? 0 : 4 + Math.random() * 10); }
      }
      if (readyAt >= 0 && !moving && settledAt < 0) settledAt = now;
      // the board reads CLEARED TO PLAY for a beat (or the flaps took too long), then lifts away
      if (outAt < 0 && readyAt >= 0 && ((settledAt >= 0 && now - settledAt > 650) || now - readyAt > 3200)) { outAt = now; el.dataset.out = '1'; }
      if (outAt >= 0 && now - outAt > 750) { el.dataset.gone = '1'; return; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { dead = true; cancelAnimationFrame(raf); };
  }, []);

  return (
    <div ref={host} data-el="loader" className={s.loader} role="status" aria-label="Loading OpenATC">
      <div className={s.board}>
        <div className={s.head}><span>Departures</span><span className={s.dot} aria-hidden="true" /></div>
        <div className={`${s.row} ${s.big}`} data-row="1" aria-hidden="true">{Array.from(TOP, (_, i) => <CellView key={i} />)}</div>
        <div className={s.label} aria-hidden="true"><span>Status</span><span><b data-pct>0</b>%</span></div>
        <div className={`${s.row} ${s.small}`} data-row="2" aria-hidden="true">{Array.from({ length: W2 }, (_, i) => <CellView key={i} />)}</div>
        <div className={s.track} aria-hidden="true"><i data-bar /></div>
      </div>
    </div>
  );
}
