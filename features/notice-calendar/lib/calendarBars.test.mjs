import assert from 'node:assert/strict';
import test from 'node:test';

import { isFoldableWeek, noticeSpans, weekBars } from './calendarBars.ts';

const WEEK = ['13', '14', '15', '16', '17', '18', '19'].map((day) => `2026-12-${day}`);
const notice = (key, opensOn, closesOn, rest = {}) => ({
  key,
  opensOn,
  closesOn,
  typeLabel: null,
  saved: false,
  stages: [],
  ...rest,
});
const spanText = (...notices) =>
  noticeSpans(notices).map(({ label, from, to }) => [label, from.slice(5), to.slice(5)]);
const bars = (...notices) => weekBars(noticeSpans(notices), WEEK);

test('접수 기간을 막대 하나로 잇는다', () => {
  assert.deepEqual(spanText(notice('a', '2026-12-15', '2026-12-16')), [[null, '12-15', '12-16']]);
  assert.deepEqual(spanText(notice('a', '2026-12-01', '2026-12-14')), [[null, '12-01', '12-14']]);
});

test('2주 넘게 받거나 한쪽 날짜만 있으면 시작하는 날과 마감하는 날에만 올린다', () => {
  assert.deepEqual(spanText(notice('a', '2026-12-01', '2026-12-15')), [
    ['시작', '12-01', '12-01'],
    ['마감', '12-15', '12-15'],
  ]);
  assert.deepEqual(spanText(notice('a', null, '2026-12-15')), [['마감', '12-15', '12-15']]);
  assert.deepEqual(spanText(notice('a', '2026-12-15', null)), [['시작', '12-15', '12-15']]);
  assert.deepEqual(spanText(notice('a', null, null)), []);
});

test('저장한 분양은 단계마다 막대를 만들고, 저장하지 않았으면 접수 기간만 만든다', () => {
  const stages = [
    { label: '특별공급', on: '2026-12-14' },
    { label: '1순위(해당지역) 시작', on: '2026-12-15' },
    { label: '1순위(해당지역) 마감', on: '2026-12-16' },
    { label: '당첨자 발표', on: '2027-01-05' },
  ];
  assert.deepEqual(spanText(notice('a', '2026-12-14', '2026-12-16', { saved: true, stages })), [
    ['특별공급', '12-14', '12-14'],
    ['1순위(해당지역)', '12-15', '12-16'],
    ['발표', '01-05', '01-05'],
  ]);
  assert.deepEqual(spanText(notice('a', '2026-12-14', '2026-12-16', { stages })), [
    [null, '12-14', '12-16'],
  ]);
});

test('주를 넘는 막대는 그 주 안으로 자르고 이어짐을 알린다', () => {
  const [bar] = bars(notice('a', '2026-12-11', '2026-12-21')).bars;
  assert.deepEqual([bar.start, bar.end, bar.continued, bar.continues], [0, 6, true, true]);
  assert.deepEqual(bars(notice('a', '2026-12-20', '2026-12-21')), { bars: [], lanes: 0 });
});

test('겹치면 다른 줄, 겹치지 않으면 같은 줄에 놓고 관심 공고가 맨 위다', () => {
  const { bars: placed, lanes } = bars(
    notice('long', '2026-12-14', '2026-12-16'),
    notice('later', '2026-12-17', '2026-12-18'),
    notice('saved', '2026-12-16', '2026-12-17', { saved: true }),
  );
  assert.deepEqual(
    placed.map(({ notice: { key }, lane }) => [key, lane]),
    [
      ['saved', 0],
      ['long', 1],
      ['later', 1],
    ],
  );
  assert.equal(lanes, 2);
});

test('이번 달의 다 지나간 주만 접는다', () => {
  assert.equal(isFoldableWeek(WEEK, '2026-12', '2026-12-20'), true);
  assert.equal(isFoldableWeek(WEEK, '2026-12', '2026-12-19'), false);
  assert.equal(isFoldableWeek(WEEK, '2026-12', '2027-01-03'), false);
});
