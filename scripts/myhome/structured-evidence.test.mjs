import assert from 'node:assert/strict';
import test from 'node:test';

import * as verifier from './verify-detail.mjs';

const hash = 'a'.repeat(64);
const ref = (cell, text, range) => ({ cell, text, ...(range && { range }) });
const identifiers = {
  group: { data: ref('A8', '대구'), header: ref('A7', '지자체명') },
  address: { data: ref('B8', '도로 1'), header: ref('B7', '도로명주소') },
  building: { data: ref('C8', ''), header: ref('C7', '동번호') },
  unit: { data: ref('D8', '308'), header: ref('D7', '호') },
  zeroDeposit: { data: ref('G8', '불가'), header: ref('G7', '무보증월세가능여부') },
};
const scope = ref('E6', '임대조건(원)', 'E6:G6');
const rent = {
  depositColumn: 5,
  monthlyRentColumn: 6,
  qualifier: '공고의 주택별 임대조건',
  explicitWon: true,
  explicitScope: true,
  depositKrw: 4185000,
  monthlyRentKrw: 98740,
  data: { deposit: ref('E8', '4185000'), monthly: ref('F8', '98740') },
  headers: { deposit: [scope, ref('E7', '보증금')], monthly: [scope, ref('F7', '임대료')] },
};
const unit = {
  group: '대구',
  address: '도로 1',
  building: null,
  unit: '308',
  zeroDeposit: '불가',
  row: 8,
  sheet: '공급',
  identifiers,
  rents: [rent],
  footnotes: [{ ...ref('A3', '* 임대조건은 계약 시 변경될 수 있습니다.'), row: 3, column: 1 }],
};
test('spreadsheet claims bind both amounts, identity, and scope to the source cells', () => {
  assert.equal(typeof verifier.verifySpreadsheetRows, 'function');
  const check = (item) =>
    verifier.verifySpreadsheetRows({ documentHash: hash, housingUnits: [item] }, hash);
  assert.equal(check(unit).accepted[0].evidence.data.deposit.cell, 'E8');
  assert.equal(check({ ...unit, unit: '1002' }).withheld, 1);
  assert.equal(check({ ...unit, zeroDeposit: '가능' }).withheld, 1);
  assert.equal(check({ ...unit, rents: [{ ...rent, monthlyRentKrw: 4185000 }] }).withheld, 1);
  assert.equal(check({ ...unit, rents: [{ ...rent, qualifier: '소득 80% 초과' }] }).withheld, 1);
  assert.equal(
    check({
      ...unit,
      rents: [
        {
          ...rent,
          headers: {
            ...rent.headers,
            monthly: [ref('E6', '임대조건(원)', 'E6:E6'), ref('F7', '임대료')],
          },
        },
      ],
    }).withheld,
    1,
  );
  assert.equal(
    check({ ...unit, rents: [{ ...rent, data: { ...rent.data, monthly: ref('F9', '98740') } }] })
      .withheld,
    1,
  );
  assert.equal(check({ ...unit, unresolvedFootnotes: [ref('A4', '* 미확인 조건')] }).withheld, 1);
});

test('repeated spreadsheet identities are held while an adjacent unit remains publishable', () => {
  const next = structuredClone(unit);
  next.row = 9;
  next.unit = '309';
  for (const { data } of Object.values(next.identifiers)) data.cell = data.cell.replace(/8$/u, '9');
  next.identifiers.unit.data.text = next.unit;
  for (const ref of Object.values(next.rents[0].data)) ref.cell = ref.cell.replace(/8$/u, '9');
  const result = verifier.verifySpreadsheetRows(
    { documentHash: hash, housingUnits: [unit, unit, next] },
    hash,
  );
  assert.deepEqual(
    result.accepted.map(({ unit }) => unit.unit),
    ['309'],
  );
  assert.deepEqual(
    result.held.map(({ code }) => code),
    ['duplicate_scope', 'duplicate_scope'],
  );
});

const located = (text, bbox) => ({ text, bbox });
const incomeTable = {
  bbox: [0, 30, 300, 60],
  caption: located('전년도 도시근로자 가구원수별 가구당 월평균소득 금액(원)', [0, 20, 300, 25]),
  default: located('1·2·3·4·5 전년도 도시근로자 월평균소득의 130% 이하', [0, 0, 300, 5]),
  dual: located('본인 및 배우자 모두 소득이 있는 경우 200% 이하', [0, 6, 300, 12]),
  footnotes: [located('* 1인가구는 20%p, 2인가구는 10%p 가산 적용한 금액', [0, 65, 300, 70])],
  cells: [
    {
      row: 2,
      column: 7,
      ratio: located('130%', [0, 40, 40, 50]),
      size: located('6인가구', [250, 30, 300, 40]),
      amount: located('12,878,142원', [250, 40, 300, 50]),
    },
    {
      row: 3,
      column: 7,
      ratio: located('200%', [0, 50, 40, 60]),
      size: located('6인가구', [250, 30, 300, 40]),
      amount: located('19,812,526원', [250, 50, 300, 60]),
    },
  ],
};

test('a shifted PDF cell withholds only the affected income row', () => {
  const [base, dual] = incomeTable.cells;
  const table = { ...incomeTable, cells: [base, { ...dual, amount: base.amount }] };
  const { accepted, withheld } = verifier.verifyIncomeTables([
    { number: 4, incomeTables: [table] },
  ]);
  assert.deepEqual(
    accepted.map(({ limitKrw }) => limitKrw),
    [12878142],
  );
  assert.equal(withheld, 1);
});

test('income claims cannot borrow a real value from a different household size or scope', () => {
  const pages = [
    {
      number: 4,
      text: '6인가구\n130% 12,878,142원\n200% 19,812,526원',
      incomeTables: [incomeTable],
    },
  ];
  const claim = {
    householdType: 'all',
    employment: 'single_or_default',
    householdSize: 6,
    page: 4,
    limitPercent: 130,
    limitKrw: 12878142,
    evidence: '12,878,142원',
  };
  const verify = (row) => verifier.verifyDetailRows('incomeLimits', [row], pages);
  assert.equal(verify(claim).accepted[0].structuredEvidence.column, 7);
  for (const changed of [
    { householdSize: 5 },
    { employment: 'dual_income' },
    { householdType: 'newlyweds' },
    { limitPercent: 200 },
    { limitKrw: 19812526 },
    { evidence: '19,812,526원' },
    { evidence: '12,878,142' },
  ]) {
    assert.equal(verify({ ...claim, ...changed }).withheld, 1);
  }
});
