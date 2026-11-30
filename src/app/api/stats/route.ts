/* /api/stats?days=7 (summary) or ?vis=<id>&days=7 (one visitor's journey). Behind the /stats password. */
import { statsAuth } from '@/lib/analytics/auth';
import { readRows } from '@/lib/analytics/server';
import { journey, summarize } from '@/lib/analytics/summary';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const denied = statsAuth(req); if (denied) return denied;
  const u = new URL(req.url);
  const days = Math.min(90, Math.max(1, Number(u.searchParams.get('days')) || 7));
  const rows = await readRows(days);
  const vis = u.searchParams.get('vis');
  const body = vis ? { events: journey(rows, vis) } : summarize(rows);
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
