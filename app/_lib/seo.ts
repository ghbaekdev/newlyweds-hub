import type { Metadata } from 'next';

import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';

import { brand } from '@/shared/lib/brand';

export const siteName = brand.name;
export const siteTitle = `${brand.name} - ${brand.slogan}`;
export const siteDescription = `${brand.description}. 정부 지원 혜택과 공공임대·공공분양 공고를 찾아보세요.`;
export const siteOrigin = process.env.SITE_URL ? new URL(process.env.SITE_URL).origin : undefined;
/** 링크 미리보기에 쓰는 공통 이미지. 페이지가 openGraph를 바꾸면 루트 값이 사라져 함께 넣는다. */
export const shareImages = [
  { url: brand.shareImage, width: 1200, height: 630, alt: `${brand.name}, ${brand.slogan}` },
];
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

/** 검색엔진과 공유에 쓰는 대표 주소. 정정공고가 올라와도 최초 공고 주소를 유지한다. */
export function canonicalHousingNoticePath({
  recruitmentId,
  slug,
}: Pick<MyhomeCatalogItem, 'recruitmentId' | 'slug'>) {
  return housingNoticePath(recruitmentId ?? slug);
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
  /** 공유되는 주소가 canonical과 다르면 넣는다. */
  sharePath: string = path,
): Metadata {
  const url = siteOrigin ? new URL(path, siteOrigin).href : undefined;

  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      title,
      description,
      url: siteOrigin ? new URL(sharePath, siteOrigin).href : undefined,
      siteName,
      locale: 'ko_KR',
      type: 'website',
      images: shareImages,
    },
  };
}
