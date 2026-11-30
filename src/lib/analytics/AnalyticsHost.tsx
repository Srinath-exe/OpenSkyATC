'use client';
/* Mounts the site's own analytics (client.ts) once, and counts a page view on each route change. */
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { startAnalytics, trackView } from './client';

export function AnalyticsHost() {
  const pathname = usePathname();
  useEffect(() => { startAnalytics(pathname); trackView(pathname); }, [pathname]);
  return null;
}
