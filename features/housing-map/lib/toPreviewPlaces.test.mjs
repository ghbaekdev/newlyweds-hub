import assert from 'node:assert/strict';
import test from 'node:test';

import { toPreviewPlaces } from './toPreviewPlaces.ts';

const entry = (address, overrides = {}) => ({
  address,
  status: 'found',
  precision: 'exact',
  lat: 37.48,
  lng: 126.99,
  stationName: '방배역',
  stationDistanceM: 420,
  attempts: 1,
  updatedAt: '2026-12-13T00:00:00Z',
  ...overrides,
});

test('toPreviewPlaces returns null when no address has a position', () => {
  const places = [{ name: '브릭스 방배', address: '서울특별시 서초구 방배동 1-1' }];
  assert.equal(toPreviewPlaces(places, []), null);
  assert.equal(
    toPreviewPlaces(places, [
      entry('서울특별시 서초구 방배동 1-1', { status: 'not_found', lat: null, lng: null }),
    ]),
    null,
  );
  assert.equal(toPreviewPlaces([], [entry('서울특별시 서초구 방배동 1-1')]), null);
});

test('toPreviewPlaces keeps order and places without a position', () => {
  const places = [
    { name: '첫 주소', address: '서울특별시 강서구 화곡동 10' },
    { name: '브릭스 방배', address: '서울특별시 서초구 방배동 1-1' },
    { name: '고덕 A-1블록', address: '경기도 평택시 고덕동 A-1블록' },
  ];
  const result = toPreviewPlaces(places, [
    entry('서울특별시 서초구 방배동 1-1'),
    entry('경기도 평택시 고덕동 A-1블록', {
      precision: 'approximate',
      lat: 37.05,
      lng: 127.05,
      stationName: '지제역',
      stationDistanceM: 900,
    }),
  ]);
  assert.deepEqual(
    result.map(({ name }) => name),
    ['첫 주소', '브릭스 방배', '고덕 A-1블록'],
  );
  assert.deepEqual(result[0], {
    name: '첫 주소',
    address: '서울특별시 강서구 화곡동 10',
    position: null,
    approximate: false,
    station: null,
    units: [],
    sourcePage: null,
  });
  assert.deepEqual(result[1], {
    name: '브릭스 방배',
    address: '서울특별시 서초구 방배동 1-1',
    position: { lat: 37.48, lng: 126.99 },
    approximate: false,
    station: { name: '방배역', distanceM: 420 },
    units: [],
    sourcePage: null,
  });
  assert.deepEqual(result[2].position, { lat: 37.05, lng: 127.05 });
  assert.equal(result[2].approximate, true);
  // 대략적인 위치에는 가까운 역을 붙이지 않는다.
  assert.equal(result[2].station, null);
});

test('toPreviewPlaces looks addresses up by their normalized form', () => {
  const result = toPreviewPlaces(
    [{ name: '트리븐 가흥', address: '  경상북도 영주시   가흥동 1490 ' }],
    [entry('경상북도 영주시 가흥동  1490', { lat: 36.82, lng: 128.62 })],
  );
  assert.deepEqual(result[0].position, { lat: 36.82, lng: 128.62 });
  // 화면에는 공고에 적힌 주소를 그대로 쓴다.
  assert.equal(result[0].address, '  경상북도 영주시   가흥동 1490 ');
});
