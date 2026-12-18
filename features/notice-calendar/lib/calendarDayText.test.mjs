import assert from 'node:assert/strict';
import test from 'node:test';

import { cellLabel, dayLabel, daySummary, monthLabel, noticeMeta } from './calendarDayText.ts';

const list = (count) => Array.from({ length: count }, () => ({}));
const day = (opens, closes, mine) => ({
  opens: list(opens),
  closes: list(closes),
  mine: list(mine),
});

test('달과 날짜 이름', () => {
  assert.equal(monthLabel('2026-12'), '2026년 12월');
  assert.equal(monthLabel('2027-01'), '2027년 1월');
  assert.equal(dayLabel('2026-12-15'), '12월 15일 화요일');
  assert.equal(dayLabel('2027-01-03'), '1월 3일 일요일');
});

test('선택한 날 건수는 마감, 시작 순이고 일정이 없으면 0건', () => {
  assert.equal(daySummary(day(1, 16, 0)), '접수 마감 16건 · 접수 시작 1건');
  assert.equal(daySummary(undefined), '접수 마감 0건 · 접수 시작 0건');
});

test('칸 이름은 날짜, 접수 시작, 접수 마감, 관심 공고 일정 순', () => {
  assert.equal(
    cellLabel('2026-12-15', day(5, 6, 2)),
    '12월 15일 화요일, 접수 시작 5건, 접수 마감 6건, 관심 공고 일정 2건',
  );
});

test('칸 이름에서 없는 일정은 뺀다', () => {
  assert.equal(cellLabel('2026-12-15', undefined), '12월 15일 화요일');
  assert.equal(cellLabel('2026-12-15', day(0, 6, 0)), '12월 15일 화요일, 접수 마감 6건');
  assert.equal(cellLabel('2026-12-15', day(0, 0, 1)), '12월 15일 화요일, 관심 공고 일정 1건');
});

test('공고 설명은 종류, 유형, 지역, 접수 기간이고 없는 값은 뺀다', () => {
  const notice = {
    kind: '임대',
    typeLabel: '매입임대',
    location: '서울 동작구',
    opensOn: '2026-12-07',
    closesOn: '2026-12-15',
  };
  assert.equal(noticeMeta(notice), '임대 · 매입임대 · 서울 동작구 · 12.07~12.15');
  assert.equal(
    noticeMeta({ ...notice, typeLabel: null, location: '', opensOn: null }),
    '임대 · ~12.15',
  );
  assert.equal(noticeMeta({ ...notice, closesOn: null }), '임대 · 매입임대 · 서울 동작구 · 12.07~');
});
