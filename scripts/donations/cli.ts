// The life of donated calls, on the server (src/lib/donations/store.ts; docs/voice-donations.md). Run through scripts/voice-donations.sh.
import { execFile } from 'node:child_process';
import { closeBatch, donateDir, expire, makeBatch, stats, validBatchName } from '../../src/lib/donations/store';

const decode = (src: string, dst: string) => new Promise<boolean>((res) => execFile('ffmpeg', ['-v', 'error', '-y', '-i', src, '-ac', '1', '-ar', '16000', '-sample_fmt', 's16', dst], { timeout: 60_000 }, (err) => res(!err)));
const [cmd, a1, a2] = process.argv.slice(2), dir = donateDir();
const say = (o: unknown) => console.log(typeof o === 'string' ? o : JSON.stringify(o, null, 2));

(async () => {
  switch (cmd) {
    case 'stats': { const s = await stats(dir); say(`${dir}\ninbox: ${s.inbox.clips} calls, ${(s.inbox.seconds / 60).toFixed(1)} min, ${(s.inbox.bytes / 1e6).toFixed(1)} MB, ${s.inbox.donors} donors, oldest ${s.inbox.oldestDays} days`); for (const b of s.batches) say(`batch ${b.name}: ${b.clips} calls, ${(b.seconds / 60).toFixed(1)} min, made ${b.createdAt?.slice(0, 10)}, deleted by ${b.deleteBy?.slice(0, 10)}`); say(`donor records: ${s.donors}`); for (const l of s.ledger) say(`done ${l.batch}: ${l.clips} calls, ${(l.seconds / 60).toFixed(1)} min, ${l.donors} donors, ${l.how}${l.model ? ` into ${l.model}` : ''}, deleted ${l.closedAt.slice(0, 10)}`); break; }
    case 'batch': { if (!validBatchName(a1)) throw new Error('usage: batch <name> (lower case, digits, dashes)'); const r = await makeBatch(dir, a1, decode); say(`batch ${a1}: ${r.clips} calls (${(r.seconds / 60).toFixed(1)} min) in ${dir}/batches/${a1}/ (manifest.jsonl, *.wav16.wav)${r.failed ? `; ${r.failed} would not decode and were deleted` : ''}`); break; }
    case 'done': { const l = await closeBatch(dir, a1, 'trained', a2 ?? null); say(`batch ${a1} deleted: ${l.clips} calls, ${l.donors} donors${l.model ? `, trained into ${l.model}` : ''} (ledger.jsonl keeps the counts)`); break; }
    case 'expire': { const r = await expire(dir); say(`${new Date().toISOString()} expire: ${r.clips} old inbox calls, ${r.batches.length} overdue batches${r.batches.length ? ` (${r.batches.join(', ')})` : ''}, ${r.donors} donor records deleted`); break; }
    default: say('usage: scripts/voice-donations.sh stats | batch <name> | done <name> [model] | expire');
  }
})().catch((e) => { console.error(String(e?.message ?? e)); process.exit(1); });
