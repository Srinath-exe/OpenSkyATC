/*
  /api/voice/donate: radio calls players chose to give for training the speech model (src/lib/donations/store.ts,
  docs/voice-donations.md). Off for everyone until they turn it on in Settings.

  POST    multipart {audio: Ogg Opus or WAV, meta: JSON}, headers x-donor (id) x-donor-token (secret) x-consent  -> {ok, clip}
  GET     headers x-donor x-donor-token   -> {clips, bytes} not yet deleted;  without them -> {collecting, consent}
  DELETE  headers x-donor x-donor-token   -> {deleted}: every clip of theirs not yet deleted, and the donor record
  The IP address is used only for the rate limit, in memory; it is never written down.
*/
import { withRequestId } from '@/lib/requestId';
import { RateLimiter, clientKey } from '../stt/handler';
import { CONSENT_VERSION, LIMITS, collecting, donateDir, donorCount, forgetDonor, saveClip } from '@/lib/donations/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const g = globalThis as unknown as { __openatcDonate?: RateLimiter };
const limiter = (g.__openatcDonate ??= new RateLimiter(30, 10));
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const who = (req: Request) => ({ id: req.headers.get('x-donor') ?? '', token: req.headers.get('x-donor-token') ?? '' });

async function handlePost(req: Request) {
  if (!collecting()) return json({ error: 'not collecting' }, 404);
  if (!limiter.take(clientKey(req.headers))) return json({ error: 'too many' }, 429);
  const len = Number(req.headers.get('content-length') || 0); if (len > LIMITS.maxBytes + 20_000) return json({ error: 'too large' }, 413);
  let form: FormData; try { form = await req.formData(); } catch { return json({ error: 'bad form' }, 400); }
  const audio = form.get('audio'), metaRaw = form.get('meta');
  if (!(audio instanceof Blob) || typeof metaRaw !== 'string' || metaRaw.length > 4000) return json({ error: 'audio and meta needed' }, 400);
  let meta: Record<string, unknown>; try { meta = JSON.parse(metaRaw); } catch { return json({ error: 'bad meta' }, 400); }
  const { id, token } = who(req);
  const r = await saveClip(donateDir(), id, token, req.headers.get('x-consent') ?? '', new Uint8Array(await audio.arrayBuffer()), meta);
  return r.ok ? json({ ok: true, clip: r.clip }) : json({ error: r.error }, r.status);
}

async function handleGet(req: Request) {
  const { id, token } = who(req);
  if (!id) return json({ collecting: collecting(), consent: CONSENT_VERSION });
  if (!limiter.take(clientKey(req.headers))) return json({ error: 'too many' }, 429);
  const r = await donorCount(donateDir(), id, token);
  return r ? json(r) : json({ clips: 0, bytes: 0 });
}

async function handleDelete(req: Request) {
  if (!limiter.take(clientKey(req.headers))) return json({ error: 'too many' }, 429);
  const { id, token } = who(req);
  const r = await forgetDonor(donateDir(), id, token);
  return r ? json(r) : json({ deleted: 0 });
}

export const POST = withRequestId(handlePost);
export const GET = withRequestId(handleGet);
export const DELETE = withRequestId(handleDelete);
