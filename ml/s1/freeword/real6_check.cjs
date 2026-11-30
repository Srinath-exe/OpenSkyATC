// Every label of the real6 exam must parse with the game's parser in its own context.   node ml/s1/freeword/real6_check.cjs [compiled dir]
const path = require('path'), fs = require('fs'); const B = path.resolve(process.argv[2] || '.tmp/gold6-now/src');
const { parseCommand } = require(path.join(B, 'lib/sim/commands.js'));
const rows = JSON.parse(fs.readFileSync('ml/s1/freeword/real6.json', 'utf8')); let bad = 0;
const ac = (l) => { const w = l.split(' '), i = w.findIndex((x) => x === 'ARR' || x === 'DEP'); const alt = w.find((x) => /^\d+ft$/.test(x)); return { callsign: w[0], altitude: alt ? parseInt(alt, 10) : 0 }; };
for (const r of rows) { const p = parseCommand(r.line, { aircraft: r.ctx.split('\n').slice(1).map(ac) }); if (!p.ok) { bad++; console.log('BAD', r.key, r.line, '|', p.errors[0]?.message); } }
console.log(rows.length, 'labels,', bad, 'do not parse');
