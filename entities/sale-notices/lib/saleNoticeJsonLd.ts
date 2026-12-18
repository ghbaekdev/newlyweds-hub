import type { SaleNotice } from '../model/types';

type Page = {
  /** 이 공고의 대표 주소 */
  url: string;
  /** 사이트 전체를 가리키는 WebSite의 @id */
  siteId: string;
};

/** 검색·답변 엔진이 읽는 분양 공고 요약(schema.org). 화면에 보이는 값만 담는다. */
export function saleNoticeJsonLd(
  notice: Pick<
    SaleNotice,
    | 'title'
    | 'kind'
    | 'address'
    | 'totalUnits'
    | 'announceDate'
    | 'application'
    | 'developer'
    | 'url'
  >,
  { url, siteId }: Page,
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url,
    name: notice.title,
    inLanguage: 'ko',
    datePublished: notice.announceDate || undefined,
    isPartOf: { '@id': siteId },
    isBasedOn: notice.url,
    mainEntity: {
      '@type': 'Offer',
      name: notice.title,
      category: notice.kind,
      businessFunction: 'http://purl.org/goodrelations/v1#Sell',
      offeredBy: notice.developer ? { '@type': 'Organization', name: notice.developer } : undefined,
      availabilityStarts: notice.application.startsOn || undefined,
      availabilityEnds: notice.application.endsOn || undefined,
      url: notice.url,
      itemOffered: {
        '@type': 'ApartmentComplex',
        name: notice.title,
        address: { '@type': 'PostalAddress', addressCountry: 'KR', streetAddress: notice.address },
        numberOfAccommodationUnits: { '@type': 'QuantitativeValue', value: notice.totalUnits },
      },
    },
  };
}
