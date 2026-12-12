import assert from 'node:assert/strict';
import test from 'node:test';

import { checkHousingDetail } from './checkHousingDetail.ts';

const main = 'a'.repeat(64);
const sheet = 'b'.repeat(64);
const source = { documentHash: main, page: 2 };
const notice = {
  slug: 'gh-1',
  announceDate: '2026-12-04',
  documents: [
    {
      title: '공고',
      main: true,
      format: 'pdf',
      url: 'https://x',
      documentHash: main,
      pageCount: 30,
    },
    {
      title: '목록',
      main: false,
      format: 'xlsx',
      url: 'https://y',
      documentHash: sheet,
      pageCount: null,
    },
  ],
};

function validResult(change = () => {}) {
  const section = (id, blocks = [{ type: 'text', text: '내용이에요.' }]) => ({
    id,
    title: id,
    source,
    blocks,
  });
  const result = {
    slug: 'gh-1',
    documentHash: main,
    startedAt: '2026-12-12T14:00:00+09:00',
    finishedAt: '2026-12-12T14:02:00+09:00',
    summary: ['첫 문장이에요.', '둘째 문장이에요.'],
    sections: [
      section('overview', [{ type: 'list', items: ['하나'] }]),
      section('units', [
        {
          type: 'table',
          caption: '주택형',
          headers: ['형', '면적'],
          rows: [['59', '59.94㎡']],
          source: { documentHash: sheet, sheet: '목록' },
        },
      ]),
      section('eligibility'),
      section('schedule', [
        { type: 'steps', items: [{ label: '접수', when: '12. 14.', how: '온라인' }] },
      ]),
      section('howToApply'),
      section('contact'),
    ],
    facts: {
      tenure: '전세',
      regions: [{ sido: '경기도', sigungu: '남양주시' }],
      targetGroups: ['일반'],
      application: { opensAt: '2026-12-14T10:00', closesAt: '2026-12-17', methods: ['온라인'] },
      recruitUnits: 14,
      homelessRequired: true,
      subscriptionAccount: { required: false, minPayments: null },
      income: [
        {
          label: '100% 이하',
          percent: 100,
          basis: '도시근로자 월평균소득',
          monthlyLimitKrwByHouseholdSize: { 2: 6452897, 3: 8168429 },
          source,
        },
      ],
      assets: [{ label: '기본', totalAssetsKrw: 345000000, carKrw: 45420000, source }],
      ageRange: { min: 19, max: 39 },
      marriage: { maxYears: 7, includesEngaged: true, unmarriedRequired: null },
      residency: { regions: ['남양주시'], note: '우선 공급' },
      costs: {
        depositMinKrw: 187610000,
        depositMaxKrw: 187610000,
        monthlyRentMinKrw: 0,
        monthlyRentMaxKrw: 0,
        salePriceMinKrw: null,
        salePriceMaxKrw: null,
      },
      exclusiveAreaM2: { min: 59.94, max: 59.94 },
    },
    unresolved: [],
  };
  change(result);
  return result;
}

test('accepts a complete result', () => {
  assert.deepEqual(checkHousingDetail(validResult(), notice), { errors: [], warnings: [] });
});

const broken = {
  'a required section is missing': (r) => r.sections.pop(),
  'sections are out of order': (r) => r.sections.reverse(),
  'a section repeats': (r) => r.sections.splice(1, 0, r.sections[0]),
  'a table row has the wrong number of cells': (r) => r.sections[1].blocks[0].rows.push(['84']),
  'a caption is not text': (r) => (r.sections[1].blocks[0].caption = { a: 1 }),
  'a source names an unknown document': (r) =>
    (r.sections[0].source = { documentHash: 'c'.repeat(64), page: 1 }),
  'a source names an inherited object key': (r) =>
    (r.sections[0].source = { documentHash: 'constructor', page: 1 }),
  'a page is outside the document': (r) => (r.sections[0].source = { ...source, page: 31 }),
  'a spreadsheet source has no sheet': (r) =>
    (r.sections[1].blocks[0].source = { documentHash: sheet, page: 1 }),
  'a step detail is not text': (r) => (r.sections[3].blocks[0].items[0].how = { a: 1 }),
  'a property limit is written as a total asset limit': (r) =>
    (r.facts.assets[0].label = '부동산(토지·건축물) 합산 기준'),
  'the application closes before the notice is announced': (r) =>
    (r.facts.application = { opensAt: null, closesAt: '2025-12-17', methods: [] }),
  'the application closes before it opens': (r) => (r.facts.application.closesAt = '2026-12-13'),
  'a date does not exist': (r) => (r.facts.application.opensAt = '2026-02-30'),
  'a larger household has a lower income limit': (r) =>
    (r.facts.income[0].monthlyLimitKrwByHouseholdSize = { 2: 6452897, 3: 5000000 }),
  'an income limit was left in thousands': (r) =>
    (r.facts.income[0].monthlyLimitKrwByHouseholdSize = { 1: 3432 }),
  'the minimum deposit exceeds the maximum': (r) => (r.facts.costs.depositMinKrw = 200000000),
  'a cost is missing instead of null': (r) => delete r.facts.costs.depositMinKrw,
  'an age is text': (r) => (r.facts.ageRange = { min: '19', max: 39 }),
  'the age range is inverted': (r) => (r.facts.ageRange = { min: 39, max: 19 }),
  'the marriage limit is text': (r) =>
    (r.facts.marriage = { maxYears: '7년', includesEngaged: true, unmarriedRequired: null }),
  'the residence note is not text': (r) => (r.facts.residency = { regions: ['구리시'], note: {} }),
  'a target group is unknown': (r) => r.facts.targetGroups.push('누구나'),
  'the result belongs to another notice': (r) => (r.slug = 'gh-2'),
};
for (const [name, change] of Object.entries(broken))
  test(`rejects a result when ${name}`, () => {
    assert.notDeepEqual(checkHousingDetail(validResult(change), notice).errors, []);
  });

test('reports malformed input as errors instead of throwing', () => {
  for (const value of [
    null,
    [],
    'x',
    { sections: [null] },
    { sections: [{ id: 'overview', blocks: [null] }] },
    validResult((r) => (r.sections[3].blocks[0].items = [null])),
    validResult((r) => (r.facts.income = [null])),
    validResult((r) => (r.facts.assets = [null])),
    validResult((r) => (r.facts.regions = [null])),
    { facts: { income: [null], assets: [null], regions: [null], targetGroups: [null] } },
  ])
    assert.ok(checkHousingDetail(value, notice).errors.length, JSON.stringify(value)?.slice(0, 80));
});

test('a PDF with an unknown page count accepts any positive page', () => {
  const unknown = {
    ...notice,
    documents: notice.documents.map((document) => ({ ...document, pageCount: null })),
  };
  const result = validResult((r) => (r.sections[0].source = { ...source, page: 99 }));
  assert.deepEqual(checkHousingDetail(result, unknown).errors, []);
  result.sections[0].source.page = 0;
  assert.equal(checkHousingDetail(result, unknown).errors.length, 1);
});

test('a likely unit mistake or an omitted marriage field is a warning', () => {
  const check = checkHousingDetail(
    validResult((r) => {
      r.facts.assets[0].totalAssetsKrw = 34_500;
      delete r.facts.marriage.unmarriedRequired;
    }),
    notice,
  );
  assert.deepEqual(check.errors, []);
  assert.equal(check.warnings.length, 2);
});

test('a requirement that could not be settled keeps its fields null', () => {
  const check = checkHousingDetail(
    validResult((r) => {
      r.facts.ageRange = { min: null, max: null };
      r.facts.marriage = { maxYears: null, includesEngaged: null, unmarriedRequired: null };
      r.facts.residency = null;
    }),
    notice,
  );
  assert.deepEqual(check.errors, []);
});

test('a supply type without an income limit has no percent or basis', () => {
  const open = (fields) =>
    checkHousingDetail(
      validResult((r) =>
        r.facts.income.push({
          label: '기준 없음(일반공급)',
          percent: null,
          basis: null,
          monthlyLimitKrwByHouseholdSize: null,
          source,
          ...fields,
        }),
      ),
      notice,
    ).errors;
  assert.deepEqual(open(), []);
  assert.equal(open({ monthlyLimitKrwByHouseholdSize: { 1: 4317797 } }).length, 2);
});
