import assert from 'node:assert/strict';
import test from 'node:test';

import { geocodeAddresses } from './geocodeAddresses.ts';

const now = Date.parse('2026-12-13T09:00:00Z');
const notFound = {
  status: 'not_found',
  precision: null,
  lat: null,
  lng: null,
  stationName: null,
  stationDistanceM: null,
};
const found = {
  status: 'found',
  precision: 'exact',
  lat: 37.48,
  lng: 126.98,
  stationName: '이수역 4호선',
  stationDistanceM: 310,
};
const row = (address, status, attempts) => ({
  ...(status === 'found' ? found : notFound),
  address,
  attempts,
  updatedAt: '2026-12-01T00:00:00.000Z',
});

test('only unknown or retryable addresses are geocoded', async () => {
  const known = [
    row('서울특별시 서초구 방배동 1955', 'found', 1),
    row('경기도 시흥시 거모동', 'not_found', 4),
    row('경기도 구리시 인창동', 'not_found', 5),
  ];
  const calls = [];
  const { rows, failed } = await geocodeAddresses({
    targets: [
      { address: ' 서울특별시  서초구 방배동 1955' },
      { address: '경기도 시흥시 거모동' },
      { address: '경기도 구리시 인창동' },
      { address: '부산광역시 서구 서대신동3가 662번지 일원' },
    ],
    known,
    now,
    geocode: async (t) => (calls.push(t.address), notFound),
  });
  assert.deepEqual(calls, ['경기도 시흥시 거모동', '부산광역시 서구 서대신동3가 662번지 일원']);
  assert.equal(rows.find((r) => r.address === '경기도 시흥시 거모동').attempts, 5);
  assert.deepEqual(
    rows.find((r) => r.address === '부산광역시 서구 서대신동3가 662번지 일원'),
    {
      ...notFound,
      address: '부산광역시 서구 서대신동3가 662번지 일원',
      attempts: 1,
      updatedAt: new Date(now).toISOString(),
    },
  );
  assert.equal(rows.length, 2);
  assert.deepEqual(failed, []);
});

test('targets are normalized and deduplicated, keeping the first name', async () => {
  const calls = [];
  const { rows } = await geocodeAddresses({
    targets: [
      { address: '서울특별시 강남구  자곡동 1', name: '강남 A1' },
      { address: ' 서울특별시 강남구 자곡동 1 ', name: '다른 이름' },
      { address: '   ' },
    ],
    known: [],
    now,
    geocode: async (t) => (calls.push(t), found),
  });
  assert.deepEqual(calls, [{ address: '서울특별시 강남구 자곡동 1', name: '강남 A1' }]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'found');
  assert.equal(rows[0].lat, 37.48);
});

test('a throwing lookup is reported, not stored', async () => {
  const { rows, failed } = await geocodeAddresses({
    targets: [{ address: 'x 1' }],
    known: [],
    now,
    geocode: async () => {
      throw new Error('429');
    },
  });
  assert.deepEqual(rows, []);
  assert.deepEqual(failed, ['x 1']);
});

test('limit caps the lookups', async () => {
  let count = 0;
  const { rows } = await geocodeAddresses({
    targets: [{ address: 'a 1' }, { address: 'b 2' }, { address: 'c 3' }],
    known: [],
    now,
    limit: 2,
    geocode: async () => (count++, notFound),
  });
  assert.equal(count, 2);
  assert.deepEqual(
    rows.map((r) => r.address),
    ['a 1', 'b 2'],
  );
});
