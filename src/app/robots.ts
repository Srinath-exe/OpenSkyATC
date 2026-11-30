import type { MetadataRoute } from 'next';
import { SITE_URL } from './_lib/site';
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: '*', allow: '/', disallow: ['/api/', '/lab/', '/design', '/map3d', '/feedback', '/reports/', '/downloads/', '/dl/', '/voice/record.html', '/stats'] }], sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL };
}
