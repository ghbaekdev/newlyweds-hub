import type { MetadataRoute } from 'next';

import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';

import { housingNoticePath, publicPaths, saleNoticePath, siteOrigin } from './_lib/seo';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteOrigin) return [];

  const [catalog, sales] = await Promise.all([
    getMyhomeCatalog(),
    getSaleSnapshot().catch(() => null),
  ]);
  const notices = catalog?.notices.filter((notice) => !notice.duplicateOf) ?? [];
  const paths = new Set([
    ...publicPaths,
    ...notices.map(({ slug }) => housingNoticePath(slug)),
    ...(sales?.notices.map(({ id }) => saleNoticePath(id)) ?? []),
  ]);

  return Array.from(paths, (path) => ({ url: new URL(path, siteOrigin).href }));
}
