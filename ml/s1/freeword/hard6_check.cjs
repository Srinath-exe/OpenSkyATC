// Every hard6 label must parse at its airport (real runways / taxiways).   node ml/s1/freeword/hard6_check.cjs  (drops the rows that do not)
process.chdir(require('path').resolve(__dirname, '../../..'));
const path = require('path'), fs = require('fs'); const B = path.resolve('.tmp/gold6-now');
const { parseCommand } = require(path.join(B, 'src/lib/sim/commands.js')); const L = JSON.parse(fs.readFileSync('.tmp/airport_lists.json', 'utf8'));
const { makeEngine } = require(path.join(B, 'tests/engine/helpers.js')); const { fromEngine } = require(path.join(B, 'src/lib/sim/dispatch.js'));
const full = {}; for (const i of Object.keys(L)) { const c = fromEngine(makeEngine(i, { seed: 1 })); full[i] = { runways: c.runways, taxiways: c.taxiways, fixes: c.fixes, stands: c.stands }; }
const ac = (l) => { const w = l.split(' '); const alt = w.find((x) => /^\d+ft$/.test(x)); return { callsign: w[0], altitude: alt ? parseInt(alt, 10) : 0 }; };
const rows = JSON.parse(fs.readFileSync('ml/s1/freeword/hard6.json', 'utf8')); const keep = []; const bad = {};
for (const r of rows) { const p = parseCommand(r.line, { aircraft: r.ctx.split('\n').slice(1).map(ac), ...full[r.icao] }); if (p.ok) keep.push(r); else { const k = r.kind + ': ' + p.errors[0].message; bad[k] = (bad[k] || 0) + 1; } }
fs.writeFileSync('ml/s1/freeword/hard6.json', JSON.stringify(keep, null, 0)); console.log(keep.length, 'of', rows.length, 'kept'); console.log(bad);
