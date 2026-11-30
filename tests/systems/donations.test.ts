// Donated radio calls (src/lib/donations/store.ts): kept only with the donor's secret, counted, deleted on request,
// frozen into a batch for training, deleted after training with only counts kept, and expired by the daily backstop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { CONSENT_VERSION, INBOX_DAYS, closeBatch, donorCount, expire, forgetDonor, makeBatch, resetSizeCache, saveClip, sniff, stats } from '../../src/lib/donations/store';
import { mulawWav, oggOpus } from '../../src/lib/voice/oggOpus';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'donate-'));
const ff = (args: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);
const decode = async (src: string, dst: string) => { try { ff(['-i', src, '-ac', '1', '-ar', '16000', '-sample_fmt', 's16', dst]); return true; } catch { return false; } };
function sine(sec: number) { const x = new Float32Array(Math.round(16000 * sec)); for (let i = 0; i < x.length; i++) x[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / 16000); return x; }
/** A real Ogg Opus file (ffmpeg's libopus), as a browser would send. */
function oggFile(dir: string, sec: number): Uint8Array { const f = path.join(dir, `s${sec}.ogg`); ff(['-f', 'lavfi', '-i', `sine=frequency=300:duration=${sec}:sample_rate=16000`, '-c:a', 'libopus', '-b:a', '24k', f]); return new Uint8Array(fs.readFileSync(f)); }
const A = { id: 'dAAAAAAAAAAAAAAAAAAAAAAAA', token: 'a'.repeat(43) }, B = { id: 'dBBBBBBBBBBBBBBBBBBBBBBBB', token: 'b'.repeat(43) };
const meta = (sec: number, extra: Record<string, unknown> = {}) => ({ sec, engine: 'server', icao: 'ksfo', heard: 'united twelve turn left heading two seven zero', line: 'UAL12 L 270', ok: true, ip: '1.2.3.4', ...extra });

test('the µ-law WAV and our Ogg muxer decode with ffmpeg; sniff tells them apart', () => {
  const dir = tmp(), w = mulawWav(sine(1.5)); fs.writeFileSync(path.join(dir, 'm.wav'), w);
  assert.equal(sniff(w), 'wav'); assert.ok(w.length < 16000 * 1.5 * 2 * 0.55, 'half the size of 16-bit audio');
  ff(['-i', path.join(dir, 'm.wav'), path.join(dir, 'm2.wav')]);
  // the muxer, fed ffmpeg's own Opus packets (one per 20 ms frame) taken back out of an Ogg file
  const ref = oggFile(dir, 2); assert.equal(sniff(ref), 'ogg');
  const packets: Uint8Array[] = []; let o = 0; const buf = new Uint8Array(fs.readFileSync(path.join(dir, 's2.ogg')));
  while (o < buf.length) { const ns = buf[o + 26], segs = buf.subarray(o + 27, o + 27 + ns); let p = o + 27 + ns, cur: number[] = [];
    for (const s of segs) { cur.push(...buf.subarray(p, p + s)); p += s; if (s < 255) { packets.push(new Uint8Array(cur)); cur = []; } } o = p; }
  const audio = packets.slice(2), ours = oggOpus(audio, audio.map(() => 960), 16000, 2 * 48000), f = path.join(dir, 'ours.ogg'); fs.writeFileSync(f, ours);
  assert.equal(sniff(ours), 'ogg');
  const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
  assert.ok(Math.abs(dur - 2) < 0.05, `decodes to the true length (${dur} s)`);
  ff(['-i', f, path.join(dir, 'ours.wav')]);
});

test('kept with the secret only, the fields cleaned, counted; delete removes all of one donor and nothing else', async () => {
  const dir = tmp(); resetSizeCache(); const ogg = oggFile(dir, 2);
  const r = await saveClip(dir, A.id, A.token, CONSENT_VERSION, ogg, meta(2)); assert.ok(r.ok, JSON.stringify(r));
  assert.equal((await saveClip(dir, A.id, 'x'.repeat(43), CONSENT_VERSION, ogg, meta(2))).ok, false, 'wrong secret');
  assert.equal((await saveClip(dir, A.id, A.token, '2020-01-01', ogg, meta(2)) as { status: number }).status, 409, 'old consent');
  assert.equal((await saveClip(dir, A.id, A.token, CONSENT_VERSION, new Uint8Array(2000), meta(2)) as { status: number }).status, 415, 'not audio');
  assert.equal((await saveClip(dir, A.id, A.token, CONSENT_VERSION, ogg, meta(60)) as { status: number }).status, 400, 'too long');
  await saveClip(dir, A.id, A.token, CONSENT_VERSION, mulawWav(sine(1)), meta(1)); await saveClip(dir, B.id, B.token, CONSENT_VERSION, ogg, meta(2));
  const day = fs.readdirSync(path.join(dir, 'inbox'))[0], kept = fs.readdirSync(path.join(dir, 'inbox', day)).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(dir, 'inbox', day, f), 'utf8')));
  assert.equal(kept.length, 3); assert.ok(kept.every(m => !('ip' in m) && m.icao === 'KSFO'), 'only the listed fields, no IP');
  assert.ok(!JSON.stringify(fs.readdirSync(path.join(dir, 'donors')).map(f => fs.readFileSync(path.join(dir, 'donors', f), 'utf8'))).includes(A.token), 'the secret is stored hashed');
  assert.deepEqual(await donorCount(dir, A.id, A.token), { clips: 2, bytes: kept.filter(m => m.donor === A.id).reduce((s, m) => s + m.bytes, 0) });
  assert.equal(await donorCount(dir, A.id, B.token), null, 'someone else cannot look');
  assert.equal(await forgetDonor(dir, A.id, B.token), null, 'or delete');
  assert.deepEqual(await forgetDonor(dir, A.id, A.token), { deleted: 2 });
  assert.equal((await stats(dir)).inbox.clips, 1, 'B kept');
});

test('batch -> trained -> deleted with counts only; withdrawing reaches into a batch; the backstop expires the rest', async () => {
  const dir = tmp(); resetSizeCache(); const ogg = oggFile(dir, 2);
  for (const d of [A, A, B]) await saveClip(dir, d.id, d.token, CONSENT_VERSION, ogg, meta(2));
  const b = await makeBatch(dir, 'r1', decode); assert.equal(b.clips, 3); assert.equal(b.failed, 0);
  const bdir = path.join(dir, 'batches', 'r1'); assert.equal(fs.readdirSync(bdir).filter(f => f.endsWith('.wav16.wav')).length, 3); assert.equal((await stats(dir)).inbox.clips, 0);
  assert.deepEqual(await forgetDonor(dir, B.id, B.token), { deleted: 1 }, 'withdraw from a batch not yet trained');
  assert.equal(fs.readFileSync(path.join(bdir, 'manifest.jsonl'), 'utf8').trim().split('\n').length, 2);
  const l = await closeBatch(dir, 'r1', 'trained', 'parakeet-110m-atc-v2');
  assert.equal(fs.existsSync(bdir), false, 'batch deleted'); assert.equal(l.clips, 2); assert.equal(l.donors, 1);
  assert.ok(!fs.readFileSync(path.join(dir, 'ledger.jsonl'), 'utf8').includes('heading'), 'the ledger has counts, not what was said');
  // the backstop: an inbox call past 90 days, a batch past 60, and the donor records with nothing left
  const now = Date.now(); await saveClip(dir, A.id, A.token, CONSENT_VERSION, ogg, meta(2), now - (INBOX_DAYS + 1) * 86400e3);
  await saveClip(dir, B.id, B.token, CONSENT_VERSION, ogg, meta(2), now); await makeBatch(dir, 'r2', decode, now - 61 * 86400e3);
  await saveClip(dir, A.id, A.token, CONSENT_VERSION, ogg, meta(2), now);
  const x = await expire(dir, now + (INBOX_DAYS + 2) * 86400e3);
  assert.deepEqual(x.batches, ['r2']); assert.equal((await stats(dir)).inbox.clips, 0); assert.equal(fs.readdirSync(path.join(dir, 'donors')).length, 0);
});
