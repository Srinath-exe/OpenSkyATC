/* /api/beat: the site's own analytics events (src/lib/analytics). Public, so rate-limited per client and size-capped. */
import { withRequestId } from '@/lib/requestId';
import { ingest } from '@/lib/analytics/server';
import { RateLimiter, clientKey } from '../voice/stt/handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const g = globalThis as unknown as { __atcBeat?: RateLimiter };
const limiter = (g.__atcBeat ??= new RateLimiter(60, 30));
const ok = () => new Response(null, { status: 204 });

async function handlePost(req: Request) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  if (origin && host && new URL(origin).host !== host) return new Response(null, { status: 403 });
  const ip = clientKey(req.headers);
  if (!limiter.take(ip)) return new Response(null, { status: 429 });
  const text = await req.text();
  if (text.length > 48 * 1024) return new Response(null, { status: 413 });
  let body: { e?: unknown };
  try { body = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
  if (!Array.isArray(body?.e)) return new Response(null, { status: 400 });
  await ingest(body.e, ip, req.headers.get('user-agent') ?? '');
  return ok();
}

export const POST = withRequestId(handlePost);
