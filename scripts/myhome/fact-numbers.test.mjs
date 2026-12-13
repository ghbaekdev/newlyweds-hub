import assert from 'node:assert/strict';
import test from 'node:test';

import { checkFactNumbers, checkTableNumbers } from './fact-numbers.mjs';

const costs = {
  depositMinKrw: null,
  depositMaxKrw: null,
  monthlyRentMinKrw: null,
  monthlyRentMaxKrw: null,
  salePriceMinKrw: null,
  salePriceMaxKrw: null,
};
const facts = (fields) => ({
  income: [],
  assets: [],
  costs,
  exclusiveAreaM2: { min: null, max: null },
  ...fields,
});
const documents = (...texts) => [
  { documentHash: 'a', pages: texts.map((text, index) => ({ number: index + 1, text })) },
];
const deposit = (value, text) =>
  checkFactNumbers(facts({ costs: { ...costs, depositMinKrw: value } }), documents(text))[0].status;

test('finds an amount written in won, thousands, ten-thousands or mixed units', () => {
  for (const text of [
    '187,610,000원',
    '187610 (천원)',
    '18,761만원',
    '1억 8,761만원',
    '1억8761만원',
  ])
    assert.equal(deposit(187_610_000, text), 'found', text);
  assert.equal(deposit(200_000_000, '보증금 2억원'), 'found');
});

test('does not accept part of a longer number', () => {
  assert.equal(deposit(345_000_000, '134,500만원'), 'missing');
  assert.equal(deposit(345_000_000, '34,5001'), 'missing');
  assert.equal(deposit(345_000_000, '면적 1.34500'), 'missing');
  assert.equal(deposit(345_000_000, '합계 34,500.'), 'found');
});

test('reports income and asset limits found on a page other than the cited one', () => {
  const source = { documentHash: 'a', page: 1 };
  const result = checkFactNumbers(
    facts({
      income: [
        { label: '70%', monthlyLimitKrwByHouseholdSize: { 2: 4693016, 3: 9999999 }, source },
        { label: '금액표 없음', monthlyLimitKrwByHouseholdSize: null, source },
      ],
      assets: [{ label: '기본', totalAssetsKrw: 345_000_000, carKrw: null, source }],
    }),
    documents('2인 4,693,016원', '총자산 34,500만원'),
  );
  assert.deepEqual(result, [
    { where: '소득 70% 2인', value: 4693016, status: 'found', pages: [1] },
    { where: '소득 70% 3인', value: 9999999, status: 'missing', pages: [] },
    { where: '자산 기본 총자산', value: 345_000_000, status: 'other_page', pages: [2] },
  ]);
});

test('looks for costs and areas in every document and skips zero', () => {
  const result = checkFactNumbers(
    facts({
      costs: { ...costs, depositMinKrw: 33_432_000, monthlyRentMinKrw: 0 },
      exclusiveAreaM2: { min: 24.89, max: 59.9 },
    }),
    [
      { documentHash: 'a', pages: [{ number: 1, text: '전용 59.90㎡' }] },
      { documentHash: 'b', pages: [{ sheet: '목록', text: '33432000 24.89' }] },
    ],
  );
  assert.deepEqual(
    result.map(({ where, status, pages }) => [where, status, pages]),
    [
      ['최소 보증금', 'found', ['목록']],
      ['최소 면적', 'found', ['목록']],
      ['최대 면적', 'found', [1]],
    ],
  );
});

test('reports table amounts whose digits differ from the documents', () => {
  const table = (rows) => ({ type: 'table', headers: ['비율', '7인'], rows });
  const result = checkTableNumbers(
    [
      {
        title: '소득·자산 기준',
        blocks: [table([['160%', '16,766,866원']]), { type: 'text', text: '9,999,999원' }],
      },
      {
        title: '임대조건',
        blocks: [
          table([
            ['59A', '187,610 (천원)'],
            ['2026. 12. 21.', '14호'],
          ]),
        ],
      },
    ],
    documents('160% 12,054,021 16,776,866', '187,610'),
  );
  assert.deepEqual(result, [
    { where: '표 소득·자산 기준', value: 16766866, status: 'missing', pages: [] },
    { where: '표 임대조건', value: 187610, status: 'found', pages: [2] },
  ]);
});

test('a table amount in ten-thousands matches a spreadsheet in won', () => {
  const sections = [
    {
      title: '임대조건',
      blocks: [{ type: 'table', rows: [['2,020만원~10,910만원', '1,607천원']] }],
    },
  ];
  const status = (text) =>
    checkTableNumbers(sections, documents(text)).map((result) => result.status);
  assert.deepEqual(status('20200000 109100000 1607000'), ['found', 'found', 'found']);
  assert.deepEqual(status('20210000 109100000 1607000'), ['missing', 'found', 'found']);
});
