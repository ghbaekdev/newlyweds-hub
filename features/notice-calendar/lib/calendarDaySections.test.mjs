import assert from 'node:assert/strict';
import test from 'node:test';

import { cellEntries, daySections } from './calendarDaySections.ts';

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

const day = ({ opens = [], closes = [], mine = [] }) => ({ opens, closes, mine });
const marks = (value) => cellEntries(value).shown.map(({ mark, title }) => `${mark}:${title}`);

test('칸에는 관심 공고, 접수 마감, 접수 시작 순으로 이름을 올린다', () => {
  assert.deepEqual(
    marks(day({ opens: [a, c], closes: [a, b], mine: [{ notice: a, label: '1순위' }] })),
    ['saved:a', 'closes:b', 'opens:c'],
  );
});

test('같은 날 시작하고 마감하는 공고는 칸에 한 번만 올린다', () => {
  assert.deepEqual(marks(day({ opens: [a, b], closes: [a] })), ['closes:a', 'opens:b']);
});

test('칸에는 이름을 세 개까지 두고 나머지는 센다', () => {
  const many = ['1', '2', '3', '4', '5'].map((key) => notice(key));
  assert.deepEqual(cellEntries(undefined), { shown: [], more: 0 });
  assert.equal(cellEntries(day({ closes: many.slice(0, 3) })).more, 0);
  assert.equal(cellEntries(day({ closes: many })).shown.length, 3);
  assert.equal(cellEntries(day({ closes: many })).more, 2);
});

test('관심 공고가 아니면 단계 이름이 없다', () => {
  assert.equal(cellEntries(day({ closes: [a] })).shown[0].label, null);
});

test('칸의 단계와 공고 이름은 짧게 쓴다', () => {
  const short = (label, title) => {
    const { shown } = cellEntries(day({ mine: [{ notice: notice('a', title), label }] }));
    return [shown[0].label, shown[0].title];
  };
  assert.deepEqual(short('접수 마감', '[정정공고] (고양)대곡역 두산위브'), [
    '마감',
    '대곡역 두산위브',
  ]);
  assert.deepEqual(short('당첨자 발표', '서초 롯데캐슬(본청약)'), [
    '발표',
    '서초 롯데캐슬(본청약)',
  ]);
  assert.deepEqual(short('1순위(기타지역) 시작', '[인천]26년 5차 청년 매입임대주택'), [
    '1순위 시작',
    '5차 청년 매입임대주택',
  ]);
  assert.deepEqual(short('2순위', '2026년 하반기 금천구 신혼부부주택'), [
    '2순위',
    '하반기 금천구 신혼부부주택',
  ]);
  assert.deepEqual(short('특별공급 시작', '[공고]'), ['특별공급 시작', '[공고]']);
});

test('칸의 공고 이름에서 연도만 빼고 임대 기간은 남긴다', () => {
  const title = (value) => cellEntries(day({ closes: [notice('a', value)] })).shown[0].title;
  for (const term of ['10년', '20년', '30년', '50년']) {
    const name = `${term} 공공임대주택 예비입주자 모집`;
    assert.equal(title(name), name);
    assert.equal(title(`[정정공고] 2026년 ${name}`), name);
  }
  for (const year of ['2026년', '2026년도', '26년', '26년도', '2030년', "'26년", '2026']) {
    assert.equal(title(`${year} 행복주택 입주자 모집`), '행복주택 입주자 모집', year);
  }
});
