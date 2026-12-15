import assert from 'node:assert/strict';
import test from 'node:test';

import {
  calendarSearchParams,
  filterCalendarNotices,
  toCalendarSearch,
} from './calendarSearchParams.ts';

const today = '2026-12-15';
const params = (query) => new URLSearchParams(query);
const defaults = {
  month: '2026-12',
  date: '2026-12-15',
  kind: null,
  region: null,
  saved: false,
  conditions: false,
};

test('아무 값도 없으면 이번 달과 오늘', () => {
  assert.deepEqual(calendarSearchParams(params(''), today), defaults);
});

test('다른 달에서 date가 없으면 1일', () => {
  assert.equal(calendarSearchParams(params('month=2027-01'), today).date, '2027-01-01');
});

test('잘못된 값은 버린다', () => {
  assert.equal(calendarSearchParams(params('month=2026-13'), today).month, '2026-12');
  assert.equal(
    calendarSearchParams(params('month=2026-02&date=2026-02-31'), today).date,
    '2026-02-01',
  );
  assert.equal(
    calendarSearchParams(params('month=2026-12&date=2027-01-05'), today).date,
    '2026-12-15',
  );
  const view = calendarSearchParams(params('kind=매매&region=화성&saved=yes&conditions=1'), today);
  assert.equal(view.kind, null);
  assert.equal(view.region, null);
  assert.equal(view.saved, false);
  assert.equal(view.conditions, false);
});

test('month 없이 date만 오면 그 날짜의 달', () => {
  const view = calendarSearchParams(params('date=2027-01-05'), today);
  assert.equal(view.month, '2027-01');
  assert.equal(view.date, '2027-01-05');
});

test('month가 잘못돼도 date가 맞으면 date의 달', () => {
  const view = calendarSearchParams(params('month=2026-13&date=2027-01-05'), today);
  assert.equal(view.month, '2027-01');
  assert.equal(view.date, '2027-01-05');
});

test('올바른 필터 값은 읽는다', () => {
  assert.deepEqual(
    calendarSearchParams(params('kind=분양&region=경기도&saved=on&conditions=on'), today),
    { ...defaults, kind: '분양', region: '경기도', saved: true, conditions: true },
  );
});

test('기본값은 주소에 쓰지 않는다', () => {
  assert.equal(toCalendarSearch(defaults, today).toString(), '');
  assert.equal(
    toCalendarSearch(
      { ...defaults, month: '2027-01', date: '2027-01-01', saved: true },
      today,
    ).toString(),
    'month=2027-01&saved=on',
  );
  assert.equal(
    toCalendarSearch(
      { ...defaults, date: '2026-12-20', kind: '임대', region: '경기도' },
      today,
    ).toString(),
    new URLSearchParams('date=2026-12-20&kind=임대&region=경기도').toString(),
  );
  assert.equal(
    toCalendarSearch({ ...defaults, conditions: true }, today).toString(),
    'conditions=on',
  );
});

const notice = (key, kind, regions, saved, matchesConditions) => ({
  key,
  kind,
  regions,
  saved,
  matchesConditions,
});

test('필터: 종류, 시·도, 관심 공고만, 내 조건', () => {
  const all = [
    notice('a', '임대', ['경기도|화성시'], true, true),
    notice('b', '분양', ['경기도'], false, true),
    notice('c', '분양', ['서울특별시|서초구'], true, false),
    notice('d', '임대', ['경기도북부|고양시'], false, false),
  ];
  const off = { kind: null, region: null, saved: false, conditions: false };
  const keys = (view) => filterCalendarNotices(all, { ...off, ...view }).map((n) => n.key);
  assert.deepEqual(keys({}), ['a', 'b', 'c', 'd']);
  assert.deepEqual(keys({ kind: '분양' }), ['b', 'c']);
  assert.deepEqual(keys({ region: '경기도' }), ['a', 'b']);
  assert.deepEqual(keys({ saved: true }), ['a', 'c']);
  assert.deepEqual(keys({ conditions: true }), ['a', 'b']);
  assert.deepEqual(keys({ kind: '임대', region: '경기도', saved: true, conditions: true }), ['a']);
});
