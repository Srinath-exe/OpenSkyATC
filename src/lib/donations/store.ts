/*
  Donated radio calls: the opt-in "Help train the speech model" setting, on the server. docs/voice-donations.md has the whole story.

  Life of a clip:
    1. inbox    The player turned the setting on and agreed. After each push-to-talk the browser compresses the call
                (Opus in Ogg, about 3 kB a second; a µ-law WAV where the browser cannot) and sends it with what the
                game understood. Saved under inbox/<day>/<clip>.{ogg,wav,json}. No IP address, no account: a random
                donor id the browser made, and the hash of a secret only that browser holds.
    2. batch    `scripts/voice-donations.sh batch <name>` freezes the inbox for one training run: moves the clips to
                batches/<name>/, decodes them to 16 kHz WAV for the trainer and writes manifest.jsonl.
    3. done     `scripts/voice-donations.sh done <name> [model]` after the run: the batch is deleted (audio, text,
                manifest). Only a ledger line with counts stays: clips, seconds, donors, model, dates.
    Withdrawal  The player's "Delete my recordings" removes every clip of theirs not yet deleted, wherever it is.
    Backstop    `expire` (daily): inbox clips older than INBOX_DAYS and batches older than BATCH_DAYS are deleted even
                if no run used them; so are donor records with nothing left.

  Everything lives in one folder (DONATE_DIR; default data/voice-donations of the checkout), outside the site and the
  public repository. VOICE_DONATE=0 turns collecting off.
*/
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** The version of the consent text the player agreed to (src/game/Settings/DonateVoice.tsx, /privacy). */
export const CONSENT_VERSION = '2026-11-28';
export const INBOX_DAYS = 90, BATCH_DAYS = 60;
export const LIMITS = { maxBytes: 400_000, minSec: 0.4, maxSec: 20, perDonorPerDay: 400, maxTotalBytes: Number(process.env.DONATE_MAX_BYTES || 5e9) };

const DONOR_RE = /^d[A-Za-z0-9_-]{20,40}$/, CLIP_RE = /^c[0-9a-z]{8,14}-[0-9a-z]{6}$/, NAME_RE = /^[a-z0-9][a-z0-9-]{0,40}$/;
export const validDonor = (id: unknown): id is string => typeof id === 'string' && DONOR_RE.test(id);
export const validBatchName = (n: unknown): n is string => typeof n === 'string' && NAME_RE.test(n);
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function donateDir(): string {
  if (process.env.DONATE_DIR) return process.env.DONATE_DIR;
  const cwd = process.cwd();
  return cwd.endsWith(path.join('.next', 'standalone')) ? path.join(cwd, '..', '..', 'data', 'voice-donations') : path.join(cwd, 'data', 'voice-donations');
}
export const collecting = () => process.env.VOICE_DONATE !== '0';

/** What a clip's file is, from its first bytes: Ogg (Opus) or a µ-law / 16-bit WAV. */
export function sniff(b: Uint8Array): 'ogg' | 'wav' | null {
  const s = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
  if (b.length > 64 && s(0, 4) === 'OggS' && s(28, 8) === 'OpusHead') return 'ogg';
  if (b.length > 44 && s(0, 4) === 'RIFF' && s(8, 4) === 'WAVE' && s(12, 4) === 'fmt ') { const fmt = b[20] | (b[21] << 8); if (fmt === 7 || fmt === 1) return 'wav'; }
  return null;
}

/** The fields of a call the server keeps (anything else the browser sends is dropped). */
export interface ClipMeta {
  clip: string; donor: string; consent: string; at: string; ext: 'ogg' | 'wav'; bytes: number; sec: number;
  codec: string; engine: string; model: string; icao: string; heard: string; line: string; ok: boolean; sayAgain: boolean; confidence: number | null; app: string;
}
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');
export function cleanMeta(raw: Record<string, unknown>): Omit<ClipMeta, 'clip' | 'donor' | 'consent' | 'at' | 'ext' | 'bytes'> {
  const sec = Number(raw.sec), conf = Number(raw.confidence);
  return {
    sec: Number.isFinite(sec) ? Math.round(sec * 100) / 100 : 0, codec: str(raw.codec, 24), engine: str(raw.engine, 16), model: str(raw.model, 64), icao: str(raw.icao, 4).toUpperCase(),
    heard: str(raw.heard, 400), line: str(raw.line, 240), ok: raw.ok === true, sayAgain: raw.sayAgain === true, confidence: Number.isFinite(conf) ? Math.round(conf * 1000) / 1000 : null, app: str(raw.app, 16),
  };
}

interface Donor { tokenHash: string; consent: string; firstAt: string; lastAt: string; day: string; today: number }
async function readJson<T>(f: string): Promise<T | null> { try { return JSON.parse(await fs.readFile(f, 'utf8')) as T; } catch { return null; } }
const donorFile = (dir: string, id: string) => path.join(dir, 'donors', `${id}.json`);

/** The donor's secret matches (the first clip sets it). */
async function checkDonor(dir: string, id: string, token: string, create: boolean, consent = CONSENT_VERSION): Promise<Donor | null> {
  if (!validDonor(id) || typeof token !== 'string' || token.length < 32 || token.length > 128) return null;
  const f = donorFile(dir, id), d = await readJson<Donor>(f), h = sha(token);
  if (d) { const a = Buffer.from(d.tokenHash, 'hex'), b = Buffer.from(h, 'hex'); return a.length === b.length && timingSafeEqual(a, b) ? d : null; }
  if (!create) return null;
  const now = new Date().toISOString(), n: Donor = { tokenHash: h, consent, firstAt: now, lastAt: now, day: now.slice(0, 10), today: 0 };
  await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f, JSON.stringify(n)); return n;
}

let sizeAt = 0, sizeVal = 0;
/** Bytes in the folder (looked at once every five minutes). */
export async function folderBytes(dir: string, now = Date.now()): Promise<number> {
  if (now - sizeAt < 300_000) return sizeVal;
  let n = 0; const walk = async (d: string) => { let es; try { es = await fs.readdir(d, { withFileTypes: true }); } catch { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) await walk(p); else n += (await fs.stat(p).catch(() => ({ size: 0 }))).size; } };
  await walk(dir); sizeAt = now; sizeVal = n; return n;
}
export function resetSizeCache(): void { sizeAt = 0; }

export type SaveResult = { ok: true; clip: string } | { ok: false; status: number; error: string };
/** Keep one donated call in the inbox. */
export async function saveClip(dir: string, donor: string, token: string, consent: string, audio: Uint8Array, raw: Record<string, unknown>, now = Date.now()): Promise<SaveResult> {
  if (consent !== CONSENT_VERSION) return { ok: false, status: 409, error: 'consent changed: agree again in Settings' };
  if (audio.length > LIMITS.maxBytes) return { ok: false, status: 413, error: 'too large' };
  const ext = sniff(audio); if (!ext) return { ok: false, status: 415, error: 'not Ogg Opus or WAV' };
  const meta = cleanMeta(raw);
  if (meta.sec < LIMITS.minSec || meta.sec > LIMITS.maxSec) return { ok: false, status: 400, error: 'length out of range' };
  if ((await folderBytes(dir, now)) > LIMITS.maxTotalBytes) return { ok: false, status: 507, error: 'collection full' };
  const d = await checkDonor(dir, donor, token, true, consent); if (!d) return { ok: false, status: 403, error: 'unknown donor' };
  const today = day(now); if (d.day !== today) { d.day = today; d.today = 0; }
  if (d.today >= LIMITS.perDonorPerDay) return { ok: false, status: 429, error: 'enough for today' };
  d.today++; d.lastAt = new Date(now).toISOString(); d.consent = consent;
  const clip = `c${now.toString(36)}-${randomBytes(4).toString('hex').slice(0, 6)}`, at = path.join(dir, 'inbox', today);
  const m: ClipMeta = { clip, donor, consent, at: new Date(now).toISOString(), ext, bytes: audio.length, ...meta };
  await fs.mkdir(at, { recursive: true });
  await fs.writeFile(path.join(at, `${clip}.${ext}`), audio); await fs.writeFile(path.join(at, `${clip}.json`), JSON.stringify(m));
  await fs.writeFile(donorFile(dir, donor), JSON.stringify(d)); sizeVal += audio.length;
  return { ok: true, clip };
}

async function listDir(d: string): Promise<string[]> { try { return await fs.readdir(d); } catch { return []; } }
async function inboxMetas(dir: string): Promise<Array<{ meta: ClipMeta; folder: string }>> {
  const out: Array<{ meta: ClipMeta; folder: string }> = [];
  for (const dd of (await listDir(path.join(dir, 'inbox'))).sort()) { const folder = path.join(dir, 'inbox', dd); for (const f of await listDir(folder)) if (f.endsWith('.json')) { const meta = await readJson<ClipMeta>(path.join(folder, f)); if (meta) out.push({ meta, folder }); } }
  return out;
}
const rmClip = async (folder: string, m: ClipMeta) => { for (const f of [`${m.clip}.${m.ext}`, `${m.clip}.json`, `${m.clip}.wav16.wav`]) await fs.rm(path.join(folder, f), { force: true }); };

/** A donor's clips not yet deleted (the inbox and open batches). */
export async function donorCount(dir: string, donor: string, token: string): Promise<{ clips: number; bytes: number } | null> {
  if (!(await checkDonor(dir, donor, token, false))) return null;
  let clips = 0, bytes = 0;
  for (const { meta } of await inboxMetas(dir)) if (meta.donor === donor) { clips++; bytes += meta.bytes; }
  for (const b of await listDir(path.join(dir, 'batches'))) for (const m of await manifest(dir, b)) if (m.donor === donor) { clips++; bytes += m.bytes; }
  return { clips, bytes };
}

/** "Delete my recordings": every clip of the donor's, in the inbox and in batches not yet trained, and the donor record. */
export async function forgetDonor(dir: string, donor: string, token: string): Promise<{ deleted: number } | null> {
  if (!(await checkDonor(dir, donor, token, false))) return null;
  let deleted = 0;
  for (const { meta, folder } of await inboxMetas(dir)) if (meta.donor === donor) { await rmClip(folder, meta); deleted++; }
  for (const b of await listDir(path.join(dir, 'batches'))) {
    const all = await manifest(dir, b), keep = all.filter(m => m.donor !== donor); if (keep.length === all.length) continue;
    for (const m of all) if (m.donor === donor) { await rmClip(path.join(dir, 'batches', b), m); deleted++; }
    await writeManifest(dir, b, keep);
  }
  await fs.rm(donorFile(dir, donor), { force: true }); resetSizeCache();
  return { deleted };
}

/* ── the lifecycle, run by scripts/voice-donations.sh ── */
export type BatchClip = ClipMeta & { wav: string };
const manifestFile = (dir: string, b: string) => path.join(dir, 'batches', b, 'manifest.jsonl');
export async function manifest(dir: string, b: string): Promise<BatchClip[]> {
  try { return (await fs.readFile(manifestFile(dir, b), 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; }
}
async function writeManifest(dir: string, b: string, rows: BatchClip[]) { await fs.writeFile(manifestFile(dir, b), rows.map(r => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '')); }

export interface Ledger { batch: string; createdAt: string; closedAt: string; how: 'trained' | 'expired'; clips: number; seconds: number; donors: number; model: string | null }
async function ledger(dir: string, l: Ledger) { await fs.mkdir(dir, { recursive: true }); await fs.appendFile(path.join(dir, 'ledger.jsonl'), JSON.stringify(l) + '\n'); }

/** Freeze the inbox into a batch for one training run; `decode` turns a clip into 16 kHz mono WAV (ffmpeg). */
export async function makeBatch(dir: string, name: string, decode: (src: string, dst: string) => Promise<boolean>, now = Date.now()): Promise<{ clips: number; seconds: number; failed: number }> {
  if (!validBatchName(name)) throw new Error('batch name: lower case letters, digits and dashes');
  const bdir = path.join(dir, 'batches', name);
  if ((await listDir(bdir)).length) throw new Error(`batch ${name} exists`);
  await fs.mkdir(bdir, { recursive: true });
  await fs.writeFile(path.join(bdir, 'batch.json'), JSON.stringify({ name, createdAt: new Date(now).toISOString(), deleteBy: new Date(now + BATCH_DAYS * 86400e3).toISOString() }));
  const rows: BatchClip[] = []; let failed = 0;
  for (const { meta, folder } of await inboxMetas(dir)) {
    const src = path.join(folder, `${meta.clip}.${meta.ext}`), raw = path.join(bdir, `${meta.clip}.${meta.ext}`), wav = path.join(bdir, `${meta.clip}.wav16.wav`);
    await fs.rename(src, raw); await fs.rm(path.join(folder, `${meta.clip}.json`), { force: true });
    if (!(await decode(raw, wav))) { failed++; await fs.rm(raw, { force: true }); await fs.rm(wav, { force: true }); continue; }
    rows.push({ ...meta, wav: path.basename(wav) });
  }
  for (const dd of await listDir(path.join(dir, 'inbox'))) if (!(await listDir(path.join(dir, 'inbox', dd))).length) await fs.rmdir(path.join(dir, 'inbox', dd)).catch(() => undefined);
  await writeManifest(dir, name, rows); resetSizeCache();
  return { clips: rows.length, seconds: Math.round(rows.reduce((s, r) => s + r.sec, 0)), failed };
}

/** After the training run: delete the batch, keep a ledger line of counts. */
export async function closeBatch(dir: string, name: string, how: 'trained' | 'expired', model: string | null = null, now = Date.now()): Promise<Ledger> {
  if (!validBatchName(name)) throw new Error('bad batch name');
  const bdir = path.join(dir, 'batches', name), info = await readJson<{ createdAt: string }>(path.join(bdir, 'batch.json'));
  if (!info) throw new Error(`no batch ${name}`);
  const rows = await manifest(dir, name);
  const l: Ledger = { batch: name, createdAt: info.createdAt, closedAt: new Date(now).toISOString(), how, clips: rows.length, seconds: Math.round(rows.reduce((s, r) => s + r.sec, 0)), donors: new Set(rows.map(r => r.donor)).size, model };
  await fs.rm(bdir, { recursive: true, force: true }); await ledger(dir, l); resetSizeCache();
  return l;
}

/** The daily backstop: old inbox clips, overdue batches, donor records with nothing left. */
export async function expire(dir: string, now = Date.now()): Promise<{ clips: number; batches: string[]; donors: number }> {
  let clips = 0; const batches: string[] = [];
  for (const { meta, folder } of await inboxMetas(dir)) if (now - Date.parse(meta.at) > INBOX_DAYS * 86400e3) { await rmClip(folder, meta); clips++; }
  for (const dd of await listDir(path.join(dir, 'inbox'))) if (!(await listDir(path.join(dir, 'inbox', dd))).length) await fs.rmdir(path.join(dir, 'inbox', dd)).catch(() => undefined);
  for (const b of await listDir(path.join(dir, 'batches'))) {
    const info = await readJson<{ createdAt: string }>(path.join(dir, 'batches', b, 'batch.json'));
    if (!info || now - Date.parse(info.createdAt) > BATCH_DAYS * 86400e3) { if (info) await closeBatch(dir, b, 'expired', null, now); else await fs.rm(path.join(dir, 'batches', b), { recursive: true, force: true }); batches.push(b); }
  }
  const live = new Set<string>(); for (const { meta } of await inboxMetas(dir)) live.add(meta.donor);
  for (const b of await listDir(path.join(dir, 'batches'))) for (const m of await manifest(dir, b)) live.add(m.donor);
  let donors = 0;
  for (const f of await listDir(path.join(dir, 'donors'))) { const id = f.replace(/\.json$/, ''), d = await readJson<Donor>(path.join(dir, 'donors', f)); if (!live.has(id) && (!d || now - Date.parse(d.lastAt) > INBOX_DAYS * 86400e3)) { await fs.rm(path.join(dir, 'donors', f), { force: true }); donors++; } }
  resetSizeCache();
  return { clips, batches, donors };
}

/** What is held now, and the ledger. */
export async function stats(dir: string, now = Date.now()) {
  const inbox = await inboxMetas(dir), oldest = inbox.reduce((m, x) => Math.min(m, Date.parse(x.meta.at)), now);
  const batches = []; for (const b of await listDir(path.join(dir, 'batches'))) { const rows = await manifest(dir, b), info = await readJson<{ createdAt: string; deleteBy: string }>(path.join(dir, 'batches', b, 'batch.json')); batches.push({ name: b, clips: rows.length, seconds: Math.round(rows.reduce((s, r) => s + r.sec, 0)), createdAt: info?.createdAt, deleteBy: info?.deleteBy }); }
  let led: Ledger[] = []; try { led = (await fs.readFile(path.join(dir, 'ledger.jsonl'), 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { /* none yet */ }
  return {
    inbox: { clips: inbox.length, seconds: Math.round(inbox.reduce((s, x) => s + x.meta.sec, 0)), bytes: inbox.reduce((s, x) => s + x.meta.bytes, 0), donors: new Set(inbox.map(x => x.meta.donor)).size, oldestDays: inbox.length ? Math.floor((now - oldest) / 86400e3) : 0 },
    batches, ledger: led, donors: (await listDir(path.join(dir, 'donors'))).length,
  };
}
