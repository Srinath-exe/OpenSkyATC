/* /stats: the site's own analytics dashboard (src/lib/analytics), behind the password in data/stats-password. */
import { statsAuth } from '@/lib/analytics/auth';
import { DASHBOARD_HTML } from '@/lib/analytics/dashboard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  const denied = statsAuth(req); if (denied) return denied;
  return new Response(DASHBOARD_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' } });
}
