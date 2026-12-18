import assert from 'node:assert/strict';
import test from 'node:test';

import { saleNoticeJsonLd } from './saleNoticeJsonLd.ts';

test('a sale notice reads as a page about apartments offered by the developer', () => {
  const page = {
    url: 'https://zipalim.app/housing/sales/2026000001',
    siteId: 'https://zipalim.app/#website',
  };
  const notice = {
    id: '2026000001',
    title: '영주 가흥 더샵',
    kind: '민영',
    address: '경북 영주시 가흥동 1',
    totalUnits: 320,
    announceDate: '2026-12-01',
    application: { startsOn: '2026-12-10', endsOn: '2026-12-12' },
    developer: '가흥개발',
    url: 'https://www.applyhome.co.kr/notice/1',
  };
  assert.deepEqual(JSON.parse(JSON.stringify(saleNoticeJsonLd(notice, page))), {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    url: page.url,
    name: notice.title,
    inLanguage: 'ko',
    datePublished: '2026-12-01',
    isPartOf: { '@id': page.siteId },
    isBasedOn: notice.url,
    mainEntity: {
      '@type': 'Offer',
      name: notice.title,
      category: '민영',
      businessFunction: 'http://purl.org/goodrelations/v1#Sell',
      offeredBy: { '@type': 'Organization', name: '가흥개발' },
      availabilityStarts: '2026-12-10',
      availabilityEnds: '2026-12-12',
      url: notice.url,
      itemOffered: {
        '@type': 'ApartmentComplex',
        name: notice.title,
        address: { '@type': 'PostalAddress', addressCountry: 'KR', streetAddress: notice.address },
        numberOfAccommodationUnits: { '@type': 'QuantitativeValue', value: 320 },
      },
    },
  });
});
