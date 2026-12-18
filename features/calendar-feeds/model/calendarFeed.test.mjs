import assert from 'node:assert/strict';
import test from 'node:test';

import { calendarFeed } from './calendarFeed.ts';

const now = Date.parse('2026-12-16T17:00:00+09:00');
const origin = 'https://example.test';
const token = 'a'.repeat(32);
const rental = {
  slug: 'rent-1',
  kind: '임대',
  title: '서초 행복주택',
  supplier: 'SH',
  supplyType: '행복주택',
  noticeStatus: '',
  regions: ['서울특별시 서초구'],
  announceDate: '2026-12-05',
  startsOn: '2026-12-16',
  endsOn: '2026-12-24',
  officialUrl: null,
  pdfStatus: 'parsed',
  pdfUrl: 'https://www.i-sh.co.kr/a.pdf',
  pdfHash: 'a'.repeat(64),
};
const busan = { ...rental, slug: 'rent-2', title: '부산 행복주택', regions: ['부산광역시 남구'] };
const catalogSale = { ...rental, slug: 'lh-1', kind: '분양', title: '안산신길2 공공분양' };
const applyhome = {
  id: '100',
  title: '트리븐 가흥',
  kind: '민영',
  region: '경상북도|영주시',
  location: '경북 영주시 가흥동',
  address: '경상북도 영주시 가흥동 1490',
  totalUnits: 765,
  announceDate: '2026-11-20',
  application: { startsOn: '2026-12-14', endsOn: '2026-12-16' },
  special: null,
  firstRank: [],
  secondRank: [],
  winnersOn: '2026-12-23',
  contract: null,
  moveInMonth: null,
  houseTypes: [],
  competition: null,
  developer: '가흥개발',
  builder: null,
  phone: null,
  regulations: [],
  url: '',
  catalogSlugs: [],
};

/** 기본은 모든 port가 성공한다. 부른 port 이름을 calls에 남긴다. */
function setup(overrides = {}) {
  const calls = [];
  const wrap = (name, value) => async () => {
    calls.push(name);
    if (value instanceof Error) throw value;
    return value;
  };
  const values = {
    saved: [{ notice_slug: 'rent-2' }],
    catalog: { notices: [rental, busan, catalogSale] },
    facts: [],
    snapshot: { fetchedAt: '', notices: [applyhome] },
    ...overrides,
  };
  const ports = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, wrap(k, v)]));
  return { ports, calls };
}
const run = (overrides, value = token) => {
  const { ports, calls } = setup(overrides);
  return calendarFeed(value, { now, origin }, ports).then((result) => ({ result, calls }));
};

test('rejects a malformed token without calling any port', async () => {
  for (const value of ['x', 'a'.repeat(4000)]) {
    const { result, calls } = await run({}, value);
    assert.deepEqual(result, { status: 'not_found' });
    assert.deepEqual(calls, []);
  }
});

test('answers not_found for a token nobody owns', async () => {
  const { result } = await run({ saved: null });
  assert.deepEqual(result, { status: 'not_found' });
});

test('answers unavailable when the catalog is missing, unverified or throws', async () => {
  for (const catalog of [null, { notices: [], verificationUnavailable: true }, new Error('x')]) {
    const { result } = await run({ catalog });
    assert.deepEqual(result, { status: 'unavailable' });
  }
});

test('answers unavailable when the facts fail', async () => {
  const { result } = await run({ facts: new Error('x') });
  assert.deepEqual(result, { status: 'unavailable' });
});

test('answers unavailable when the applyhome snapshot is missing or throws', async () => {
  for (const snapshot of [null, new Error('x')]) {
    const { result } = await run({ snapshot });
    assert.deepEqual(result, { status: 'unavailable' });
  }
});

test('answers unavailable when the saved lookup throws', async () => {
  const { result } = await run({ saved: new Error('x') });
  assert.deepEqual(result, { status: 'unavailable' });
});

test('serves a saved rental outside the capital area', async () => {
  const { result } = await run();
  assert.equal(result.status, 'ok');
  assert.ok(result.body.includes('접수 시작 · 부산 행복주택'));
  assert.ok(result.body.includes('X-WR-CALNAME:내집알림 관심 공고'));
  assert.ok(!result.body.includes('서초 행복주택'));
});

test('serves the current dates of a sale saved under its old slug', async () => {
  const linked = { ...applyhome, catalogSlugs: ['lh-1'] };
  const { result } = await run({
    saved: [{ notice_slug: 'lh-1' }],
    snapshot: { fetchedAt: '', notices: [linked] },
  });
  assert.equal(result.status, 'ok');
  assert.ok(result.body.includes('트리븐 가흥'));
  // 청약홈 분양의 일정은 특별공급·순위·당첨자 발표·계약이고, 이 픽스처에는 당첨자 발표만 있다.
  assert.ok(result.body.includes('DTSTART;VALUE=DATE:20261223'));
  assert.ok(result.body.includes('URL:https://example.test/housing/sales/100'));
});

test('follows a sale saved before its correction to the correction notice', async () => {
  const original = { ...catalogSale, regions: ['경기도 안산시'] };
  const correction = {
    ...original,
    slug: 'lh-2',
    title: '[정정공고]안산신길2 공공분양',
    startsOn: '2026-12-20',
    endsOn: '2026-12-22',
  };
  const { result } = await run({
    saved: [{ notice_slug: 'lh-1' }],
    catalog: { notices: [original, correction] },
  });
  assert.equal(result.status, 'ok');
  assert.ok(result.body.includes('URL:https://example.test/housing/lh-2'));
  assert.ok(result.body.includes('DTSTART;VALUE=DATE:20261220'));
  assert.ok(result.body.includes('DTSTART;VALUE=DATE:20261222'));
  assert.ok(!result.body.includes('DTSTART;VALUE=DATE:20261216'));
  assert.ok(!result.body.includes('DTSTART;VALUE=DATE:20261224'));
  assert.ok(!result.body.includes('/housing/lh-1'));
});

test('answers unavailable when the published catalog has no notices', async () => {
  const { result } = await run({ catalog: { notices: [] } });
  assert.equal(result.status, 'unavailable');
});

test('serves an empty calendar only when nothing is saved', async () => {
  const { result } = await run({ saved: [] });
  assert.equal(result.status, 'ok');
  assert.ok(!result.body.includes('BEGIN:VEVENT'));
  assert.ok(result.body.includes('X-WR-CALNAME:내집알림 관심 공고'));
});
