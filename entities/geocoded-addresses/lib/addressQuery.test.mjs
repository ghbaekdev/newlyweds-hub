import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

import { addressQuery } from './addressQuery.ts';
import { normalizeAddress } from './normalizeAddress.ts';

test('normalizeAddress trims and collapses whitespace', () => {
  assert.equal(
    normalizeAddress('  서울특별시   서초구\t서초동 1448번지 '),
    '서울특별시 서초구 서초동 1448번지',
  );
});

const cases = [
  [
    '부산광역시 부산진구 양정동 320-1번지 일원(양정1가로구역가로주택정비사업)',
    {
      query: '부산광역시 부산진구 양정동 320-1',
      exact: true,
      keywords: ['양정1가로구역가로주택정비사업'],
      sido: '부산광역시',
      sigungu: '부산진구',
    },
  ],
  [
    '전남광주통합특별시 북구 용두동 296-1 번지 일원',
    {
      query: '전남광주통합특별시 북구 용두동 296-1',
      exact: true,
      keywords: [],
      sido: '전남광주통합특별시',
      sigungu: '북구',
    },
  ],
  [
    '서울특별시 서초구 서초동 1448번지',
    {
      query: '서울특별시 서초구 서초동 1448',
      exact: true,
      keywords: [],
      sido: '서울특별시',
      sigungu: '서초구',
    },
  ],
  [
    '경기도 시흥시 거모동, 군자동 일원 시흥거모 공공주택지구내 A-10블록',
    {
      query: '경기도 시흥시 거모동',
      exact: false,
      keywords: ['시흥거모 공공주택지구 A-10블록', '시흥거모 공공주택지구'],
      sido: '경기도',
      sigungu: '시흥시',
    },
  ],
  [
    '경기도 의정부시 고산동 536번지 일원 의정부법조타운 공공주택지구 내 S3블록',
    {
      query: '경기도 의정부시 고산동 536',
      exact: true,
      keywords: ['의정부법조타운 공공주택지구 S3블록', '의정부법조타운 공공주택지구'],
      sido: '경기도',
      sigungu: '의정부시',
    },
  ],
  [
    '경기도 용인시 처인구 원삼면 용인반도체클러스터 일반산업단지 D2BL',
    {
      query: '경기도 용인시 처인구 원삼면',
      exact: false,
      keywords: ['용인반도체클러스터 일반산업단지 D2BL', '용인반도체클러스터 일반산업단지'],
      sido: '경기도',
      sigungu: '용인시 처인구',
    },
  ],
];
for (const [address, expected] of cases)
  test(`addressQuery ${address}`, () => assert.deepEqual(addressQuery(address), expected));

test('road address keeps its building number', () => {
  assert.equal(addressQuery('서울특별시 서초구 방배로 123').query, '서울특별시 서초구 방배로 123');
  assert.equal(addressQuery('서울특별시 서초구 방배로 123').exact, true);
});

test('lot numbers on mountains, under 읍 and 리, and before a comma', () => {
  assert.equal(
    addressQuery('경기도 용인시 처인구 양지읍 양지리 산105-8번지 일원').query,
    '경기도 용인시 처인구 양지읍 양지리 산105-8',
  );
  assert.equal(
    addressQuery('경기도 화성시 만세구 향남읍 상신리 산 13-13 일원').query,
    '경기도 화성시 만세구 향남읍 상신리 산 13-13',
  );
  assert.deepEqual(addressQuery('전남광주통합특별시 광양시 중동 1294, 1294-1번지'), {
    query: '전남광주통합특별시 광양시 중동 1294',
    exact: true,
    keywords: [],
    sido: '전남광주통합특별시',
    sigungu: '광양시',
  });
  assert.deepEqual(addressQuery('부산광역시 연제구 연산동 418-8(외1필지)').keywords, []);
});

test('a lot address in parentheses is used when the main text has none', () => {
  assert.deepEqual(
    addressQuery('경기도 파주시 파주운정3지구 주상복합 3블록(경기도 파주시 동패동 1673번지 일원)'),
    {
      query: '경기도 파주시 동패동 1673',
      exact: true,
      keywords: ['파주운정3지구 주상복합 3블록', '파주운정3지구 주상복합'],
      sido: '경기도',
      sigungu: '파주시',
    },
  );
  assert.equal(
    addressQuery('충청남도 논산시 내동3지구 도시개발구역 7블록 1로트 (내동 495번지 외)').query,
    '충청남도 논산시 내동 495',
  );
});

test('특례시 matches its 시 and a sido without sigungu has none', () => {
  const hwaseong = addressQuery('경기도 화성특례시 동탄구 반송동 95번지[동탄(1) M1-1-2블록]');
  assert.equal(hwaseong.sigungu, '화성시 동탄구');
  assert.equal(hwaseong.query, '경기도 화성시 동탄구 반송동 95');
  const sejong = addressQuery(
    '세종특별자치시 합강동 40번지 일원(행정중심복합도시 5-1생활권 L11BL)',
  );
  assert.equal(sejong.sigungu, null);
  assert.equal(sejong.query, '세종특별자치시 합강동 40');
  assert.deepEqual(sejong.keywords, [
    '행정중심복합도시 5-1생활권 L11BL',
    '행정중심복합도시 5-1생활권',
  ]);
  assert.deepEqual(addressQuery('제주특별자치도 제주시 삼도이동 1246-1 외 4필지'), {
    query: '제주특별자치도 제주시 삼도이동 1246-1',
    exact: true,
    keywords: [],
    sido: '제주특별자치도',
    sigungu: null,
  });
});

const CACHE = new URL('../../../.cache/myhome/applyhome.json', import.meta.url);
test('every cached 청약홈 address gets a sido and a query', { skip: !existsSync(CACHE) }, () => {
  const { notices } = JSON.parse(readFileSync(CACHE, 'utf8'));
  for (const { address } of notices) {
    if (!address) continue;
    const result = addressQuery(address);
    assert.ok(result.sido && result.query.startsWith(result.sido), address);
    assert.ok(
      result.keywords.every((keyword) => keyword.trim() === keyword && keyword),
      address,
    );
  }
});
