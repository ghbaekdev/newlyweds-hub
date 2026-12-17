import type { MetadataRoute } from 'next';

import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';

import { canonicalHousingNoticePath, publicPaths, saleNoticePath, siteOrigin } from './_lib/seo';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteOrigin) return [];

  const [catalog, sales] = await Promise.all([
    getMyhomeCatalog(),
    getSaleSnapshot().catch(() => null),
  ]);
  const notices = catalog?.notices.filter((notice) => !notice.duplicateOf) ?? [];
  // 공고 상세는 게시일에 내용이 정해지므로 게시일을 lastmod로 알린다.
  const entries = new Map<string, string | null>([
    ...publicPaths.map((path) => [path, null] as const),
    ...notices.map((notice) => [canonicalHousingNoticePath(notice), notice.announceDate] as const),
    ...(sales?.notices.map(({ id, announceDate }) => [saleNoticePath(id), announceDate] as const) ??
      []),
  ]);

  return Array.from(entries, ([path, announceDate]) => ({
    url: new URL(path, siteOrigin).href,
    lastModified: announceDate && ISO_DATE.test(announceDate) ? announceDate : undefined,
  }));
}
