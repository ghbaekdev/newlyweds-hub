import type { Metadata } from 'next';

import { brand } from '@/shared/lib/brand';

export const siteName = brand.name;
export const siteTitle = `${brand.name} - ${brand.slogan}`;
export const siteDescription = `${brand.description}. 정부 지원 혜택과 공공임대·공공분양 공고를 찾아보세요.`;
export const siteOrigin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : undefined;
export const publicPaths = [
  '/',
  '/benefits',
  '/housing',
  '/housing/sales',
  '/map',
  '/calendar',
  '/about',
  '/guide',
  '/contact',
  '/terms',
  '/privacy',
] as const;

export function housingNoticePath(slug: string): `/housing/${string}` {
  return `/housing/${encodeURIComponent(slug)}`;
}

export function saleNoticePath(id: string): `/housing/sales/${string}` {
  return `/housing/sales/${encodeURIComponent(id)}`;
}

export function pageMetadata(
  path:
    | (typeof publicPaths)[number]
    | ReturnType<typeof housingNoticePath>
    | ReturnType<typeof saleNoticePath>,
  title: string,
  description: string,
): Metadata {
  const url = siteOrigin ? new URL(path, siteOrigin).href : undefined;

  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: { title, description, url, siteName, locale: 'ko_KR', type: 'website' },
  };
}
