/* The /stats password: one line in data/stats-password (git-ignored). Any user name; the browser asks once. */
import { readFileSync } from 'node:fs';
import { timingSafeEqual, createHash } from 'node:crypto';
import { statsPasswordFile } from './server';

export function statsAuth(req: Request): Response | null {
  let want = '';
  try { want = readFileSync(statsPasswordFile(), 'utf8').trim(); } catch { /* no password set */ }
  if (!want) return new Response('Stats are off: put a password in data/stats-password.', { status: 503 });
  const h = req.headers.get('authorization') ?? '';
  const given = h.startsWith('Basic ') ? Buffer.from(h.slice(6), 'base64').toString('utf8').split(':').slice(1).join(':') : '';
  const a = createHash('sha256').update(given).digest(); const b = createHash('sha256').update(want).digest();
  if (given && timingSafeEqual(a, b)) return null;
  return new Response('Password needed', { status: 401, headers: { 'www-authenticate': 'Basic realm="OpenATC stats", charset="UTF-8"', 'cache-control': 'no-store' } });
}
