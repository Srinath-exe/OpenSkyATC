// Round 5: keep rows whose label the game parses, and give the text the form the model really gets (understand().transcript) for
// most of them.   node ml/data/check5.cjs <compiled src dir> <in> <out>
const fs = require('fs'), path = require('path'); const S = path.resolve(process.argv[2]);
const { parseCommand } = require(path.join(S, 'lib/sim/commands.js')); const { understand } = require(path.join(S, 'lib/voice/understand.js'));
const ac = (l) => { const w = l.split(' '), i = w.findIndex((x) => x === 'ARR' || x === 'DEP'); const alt = w.find((x) => /^\d+ft$/.test(x)); return { callsign: w[0], altitude: alt ? parseInt(alt, 10) : 0, ...(i < 0 ? {} : { plan: { kind: w[i] === 'ARR' ? 'arrival' : 'departure', runway: w.slice(i + 1).find((x) => /^\d{1,2}[LRC]?$/.test(x)) ?? null, gateRef: w[i] === 'ARR' ? 'STAND' : null } }) }; };
const rows = fs.readFileSync(process.argv[3], 'utf8').trim().split('\n').map(JSON.parse), out = [], bad = {}, clash = []; let changed = 0, l0same = 0, l0other = 0;
rows.forEach((r, i) => {
  const pc = { aircraft: r.ctx.split('\n').slice(1).filter(Boolean).map(ac) };
  const g = r.line === 'SAY AGAIN' ? null : parseCommand(r.line, pc);
  if (g && !g.ok) { const k = r.line.replace(/^\S+ /, '').replace(/\d+/g, '#') + ' | ' + g.errors[0]?.message; bad[k] = (bad[k] || 0) + 1; return; }
  const u = understand(r.said, pc, 0);
  if (u.ok && g) { const p = parseCommand(u.line, pc); if (p.ok && JSON.stringify(p.ast) === JSON.stringify(g.ast)) l0same++; else { l0other++; clash.push([r.said, r.line, u.line]); } }
  if (u.ok && !g) clash.push([r.said, 'SAY AGAIN', u.line]);
  if (i % 4 && u.transcript && u.transcript !== r.said) { r.said = u.transcript; changed++; }
  out.push(JSON.stringify(r));
});
fs.writeFileSync(process.argv[4], out.join('\n') + '\n');
console.log({ in: rows.length, kept: out.length, changed, l0same, l0other }); console.log(Object.entries(bad).sort((a, b) => b[1] - a[1]).slice(0, 10)); console.log('rules differ:', clash.length); for (const c of clash.filter((_, i) => i % Math.max(1, Math.floor(clash.length / 45)) === 0)) console.log('  ', c.join(' | '));
