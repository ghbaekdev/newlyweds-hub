import assert from 'node:assert/strict';
import test from 'node:test';

import { daySections } from './calendarDaySections.ts';

const notice = (key, title = key) => ({ key, title });
const a = notice('a');
const b = notice('b');
const c = notice('c');

const summary = (day) =>
  daySections(day).map(({ title, rows }) => [
    title,
    rows.map(({ notice: { key }, stage }) => (stage ? `${key}:${stage}` : key)),
  ]);

test('관심 공고, 그 밖의 접수 마감, 접수 시작 순이고 뒤 구역에서 관심 공고를 뺀다', () => {
  assert.deepEqual(
    summary({
      opens: [a, c],
      closes: [a, b],
      mine: [{ notice: a, label: '1순위' }],
    }),
    [
      ['내 관심 공고', ['a:1순위']],
      ['그 밖의 접수 마감', ['b']],
      ['접수 시작', ['c']],
    ],
  );
});

test('관심 공고가 없는 날은 접수 마감', () => {
  assert.deepEqual(summary({ opens: [], closes: [b], mine: [] }), [['접수 마감', ['b']]]);
});

test('빈 구역은 만들지 않는다', () => {
  assert.deepEqual(summary(undefined), []);
  assert.deepEqual(summary({ opens: [], closes: [a], mine: [{ notice: a, label: '접수 마감' }] }), [
    ['내 관심 공고', ['a:접수 마감']],
  ]);
});

test('같은 공고의 단계가 하루에 둘이면 둘 다 보인다', () => {
  assert.deepEqual(
    summary({
      opens: [],
      closes: [],
      mine: [
        { notice: a, label: '1순위 마감' },
        { notice: a, label: '2순위' },
      ],
    }),
    [['내 관심 공고', ['a:1순위 마감', 'a:2순위']]],
  );
});
