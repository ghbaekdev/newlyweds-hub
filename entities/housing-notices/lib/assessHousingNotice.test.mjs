import assert from 'node:assert/strict';
import test from 'node:test';

import {
  singleOlder,
  singleYouth,
  asOf as youthAsOf,
} from '../../household-profiles/lib/testProfiles.fixture.mjs';
import { assessHousingNotice } from './assessHousingNotice.ts';

const asOf = '2026-12-04';
const tier = (label, limits, percent = 100) => ({
  label,
  percent,
  basis: '도시근로자 월평균소득',
  monthlyLimitKrwByHouseholdSize: limits,
  source: {},
});
const asset = (label, totalAssetsKrw, carKrw) => ({ label, totalAssetsKrw, carKrw, source: {} });

// LH 2015122300021156, GH apply-01-864 공고문의 값
const lh = {
  tenure: '월세',
  regions: [{ sido: '서울특별시', sigungu: '강동구' }],
  targetGroups: ['신혼부부', '예비신혼부부', '신생아가구', '한부모가족', '기타'],
  application: { opensAt: null, closesAt: null, methods: [] },
  recruitUnits: 83,
  homelessRequired: true,
  subscriptionAccount: { required: false, minPayments: null },
  income: [
    tier('1·2·3·4순위 70% 이하', { 2: 4693016, 3: 5717900, 4: 6161541 }, 70),
    tier(
      '본인과 배우자 모두 소득이 있는 경우 90% 이하',
      { 2: 5866270, 3: 7351586, 4: 7921982 },
      90,
    ),
  ],
  assets: [
    asset('2023. 3. 28. 이후 출산 자녀 없음', 345_000_000, 45_420_000),
    asset('2023. 3. 28. 이후 출산 자녀 2인 이상', 413_000_000, 54_510_000),
  ],
  ageRange: null,
  marriage: { maxYears: 7, includesEngaged: true },
  residency: null,
  costs: {
    depositMinKrw: 3_430_000,
    depositMaxKrw: 33_432_000,
    monthlyRentMinKrw: 239_570,
    monthlyRentMaxKrw: 849_760,
    salePriceMinKrw: null,
    salePriceMaxKrw: null,
  },
  exclusiveAreaM2: { min: 24.89, max: 72.31 },
};
const ghIncome = [
  tier('2023년 3월 28일 이후 출생한 자녀가 없는 가구 70% 이하', { 3: 5717900 }, 70),
  tier('2023년 3월 28일 이후 출생한 자녀가 없는 가구 100% 이하', { 3: 8168429 }),
  tier('2023년 3월 28일 이후 자녀 1명 있는 가구(+10%) 100% 이하', { 3: 8985272 }),
  tier('2023년 3월 28일 이후 자녀 2명 있는 가구(+20%) 100% 이하', { 3: 9802115 }),
];

const empty = {
  desired_regions: [],
  marriage_status: null,
  marriage_registered_on: null,
  household_size: null,
  housing_conditions: null,
};
const couple = (fields, conditions) => ({
  ...empty,
  desired_regions: ['서울특별시|강동구'],
  marriage_status: 'married',
  marriage_registered_on: '2024-05-01',
  household_size: 3,
  ...fields,
  housing_conditions: {
    householdHomeOwnership: 'not_owned',
    assessedHouseholdIncomeKrw: 5_000_000,
    dualIncome: false,
    totalAssetsKrw: 100_000_000,
    hasVehicle: false,
    ...conditions,
  },
});
const item = (key, facts, profile) =>
  assessHousingNotice({ ...lh, ...facts }, profile, asOf).items.find((entry) => entry.key === key);
const status = (...args) => item(...args)?.status;

test('a notice without details or a household without answers is never ineligible', () => {
  assert.deepEqual(assessHousingNotice(null, couple(), asOf), { status: '확인 필요', items: [] });
  const strict = {
    ...lh,
    ageRange: { min: 19, max: 39 },
    marriage: { maxYears: 7, includesEngaged: false, unmarriedRequired: true },
    targetGroups: ['신혼부부', '다자녀', '고령자', '청년', '수급자·차상위', '신생아가구'],
    subscriptionAccount: { required: true, minPayments: 6 },
  };
  for (const facts of [lh, strict, { ...strict, tenure: '분양' }]) {
    const result = assessHousingNotice(facts, empty, asOf);
    assert.equal(result.status, '확인 필요');
    assert.ok(result.items.every((entry) => entry.status !== '부적합'));
  }
});

test('unsettled facts are never a reason to reject', () => {
  const unsettled = {
    ...lh,
    regions: [{ sido: '서울특별시', sigungu: null }],
    targetGroups: [],
    homelessRequired: null,
    subscriptionAccount: { required: null, minPayments: null },
    income: [tier('기준', null)],
    assets: [asset('기준', null, null)],
    ageRange: { min: null, max: null },
    marriage: { maxYears: null, includesEngaged: null, unmarriedRequired: null },
    costs: Object.fromEntries(Object.keys(lh.costs).map((key) => [key, null])),
  };
  const profile = couple({}, { applicantBirthYear: 1950, totalAssetsKrw: 9e9 });
  const { items } = assessHousingNotice(unsettled, profile, asOf);
  assert.deepEqual([...new Set(items.map((entry) => entry.status))], ['확인 필요']);
  assert.equal(status('income', { income: [] }, profile), '확인 필요');
});

test('the overall status is the worst item', () => {
  assert.equal(assessHousingNotice(lh, couple(), asOf).status, '적합');
  assert.equal(
    assessHousingNotice(lh, couple({}, { totalAssetsKrw: null }), asOf).status,
    '확인 필요',
  );
  assert.equal(
    assessHousingNotice(
      lh,
      couple({}, { totalAssetsKrw: null, householdHomeOwnership: 'owned' }),
      asOf,
    ).status,
    '부적합',
  );
});

test('region compares districts and leaves an unknown district open', () => {
  assert.equal(status('region', {}, couple()), '적합');
  assert.equal(
    status('region', { regions: [{ sido: '서울특별시', sigungu: null }] }, couple()),
    '확인 필요',
  );
  assert.equal(status('region', {}, couple({ desired_regions: ['경기도'] })), '부적합');
});

test('home ownership is judged on the whole household', () => {
  const owner = (householdHomeOwnership) =>
    status('homeless', {}, couple({}, { householdHomeOwnership }));
  assert.equal(owner('owned'), '부적합');
  assert.equal(owner('not_owned'), '적합');
  assert.equal(owner('unknown'), '확인 필요');
  assert.equal(owner(undefined), '확인 필요');
  assert.equal(status('homeless', { homelessRequired: false }, couple()), undefined);
});

test('LH income depends on whether both spouses earn', () => {
  const income = (dualIncome) =>
    status('income', {}, couple({}, { assessedHouseholdIncomeKrw: 6_500_000, dualIncome }));
  assert.equal(income(true), '적합');
  assert.equal(income(false), '부적합');
  assert.equal(income(undefined), '확인 필요');
});

test('GH income above the tier without children stays open until every tier is exceeded', () => {
  const income = (value, conditions) =>
    status(
      'income',
      { income: ghIncome },
      couple({}, { assessedHouseholdIncomeKrw: value, ...conditions }),
    );
  assert.equal(income(5_000_000), '적합');
  assert.equal(income(9_000_000), '확인 필요');
  assert.equal(income(10_000_000), '부적합');
});

test('income needs a saved amount and a listed household size', () => {
  const income = { assessedHouseholdIncomeKrw: 1e7, dualIncome: true };
  assert.equal(status('income', {}, couple({}, income)), '부적합');
  assert.equal(
    status('income', {}, couple({}, { ...income, assessedHouseholdIncomeKrw: undefined })),
    '확인 필요',
  );
  assert.equal(status('income', {}, couple({ household_size: 9 }, income)), '확인 필요');
});

test('a pregnancy or a welfare status keeps an exceeded limit open', () => {
  const over = { assessedHouseholdIncomeKrw: 6_000_000 };
  assert.equal(status('income', {}, couple({}, over)), '부적합');
  assert.equal(status('income', {}, couple({}, { ...over, pregnant: true })), '확인 필요');
  assert.equal(status('income', {}, couple({}, { ...over, lowIncomeEligible: true })), '확인 필요');
  assert.equal(
    status('assets', {}, couple({}, { totalAssetsKrw: 9e8, lowIncomeEligible: true })),
    '확인 필요',
  );
});

test('assets are judged on both total and car across the tiers', () => {
  const assets = (conditions) => status('assets', {}, couple({}, conditions));
  assert.equal(assets({}), '적합');
  assert.equal(assets({ totalAssetsKrw: 400_000_000 }), '확인 필요');
  assert.equal(assets({ totalAssetsKrw: 420_000_000 }), '부적합');
  assert.equal(assets({ hasVehicle: true, vehicleValueKrw: 60_000_000 }), '부적합');
  assert.equal(assets({ hasVehicle: true }), '확인 필요');
});

test('age from a birth year stays open when the birthday decides', () => {
  const age = (applicantBirthYear, partnerBirthYear, fields) =>
    status(
      'age',
      { ageRange: { min: 19, max: 39 } },
      couple(fields, { applicantBirthYear, partnerBirthYear }),
    );
  assert.equal(age(1987, 1970), '적합');
  assert.equal(age(1986, 1970), '확인 필요');
  assert.equal(age(1970, 1970), '부적합');
  assert.equal(age(1970, undefined), '확인 필요');
  assert.equal(age(1970, undefined, { marriage_status: 'other' }), '부적합');
  assert.equal(status('age', {}, couple()), undefined);
});

test('an exceeded marriage period rejects only notices for newlyweds alone', () => {
  const old = couple({ marriage_registered_on: '2018-12-03' });
  const only = { targetGroups: ['신혼부부', '예비신혼부부'] };
  assert.equal(assessHousingNotice({ ...lh, ...only }, old, asOf).status, '부적합');
  assert.equal(status('marriage', only, old), '부적합');
  assert.equal(status('marriage', {}, old), '확인 필요');
  assert.notEqual(assessHousingNotice(lh, old, asOf).status, '부적합');
  assert.equal(status('marriage', only, couple({ marriage_registered_on: '2019-12-04' })), '적합');
});

test('marriage requirements for engaged couples and unmarried applicants', () => {
  const engaged = couple({ marriage_status: 'prospective', marriage_registered_on: null });
  assert.equal(status('marriage', {}, engaged), '적합');
  assert.equal(
    status('marriage', { marriage: { maxYears: 7, includesEngaged: false } }, engaged),
    '확인 필요',
  );
  const unmarried = {
    marriage: { maxYears: null, includesEngaged: null, unmarriedRequired: true },
  };
  assert.equal(status('marriage', unmarried, couple()), '부적합');
  assert.equal(status('marriage', unmarried, engaged), '확인 필요');
  assert.equal(status('marriage', unmarried, couple({ marriage_status: 'other' })), '적합');
  assert.equal(status('marriage', { marriage: null }, couple()), undefined);
});

test('targets match any group the household can be recognized in', () => {
  const target = (targetGroups, fields, conditions, facts) =>
    status('target', { targetGroups, ...facts }, couple(fields, conditions));
  const nineYears = { marriage_registered_on: '2017-12-01' };
  assert.equal(target(['일반'], nineYears), '적합');
  assert.equal(target(['신혼부부']), '적합');
  assert.equal(target(['대학생', '자립준비청년']), '확인 필요');
  assert.equal(
    target(
      ['청년', '신혼부부'],
      nineYears,
      { applicantBirthYear: 1981, partnerBirthYear: 1981 },
      { ageRange: { min: 19, max: 39 } },
    ),
    '부적합',
  );
  assert.equal(target(['청년'], {}, { applicantBirthYear: 1995 }), '확인 필요');
  assert.equal(
    target(['청년'], { marriage_status: 'other' }, { applicantBirthYear: 1995 }),
    '적합',
  );
  assert.equal(target(['예비신혼부부'], { marriage_status: 'prospective' }), '적합');
  assert.equal(target(['신혼부부', '기타'], nineYears), '확인 필요');
  assert.equal(
    target(['고령자'], { marriage_status: 'other' }, { applicantBirthYear: 1960 }),
    '적합',
  );
  assert.equal(target(['한부모가족']), '확인 필요');
  assert.equal(target(['수급자·차상위'], {}, { lowIncomeEligible: true }), '적합');
  assert.equal(target(['수급자·차상위'], {}, { lowIncomeEligible: false }), '부적합');
  assert.equal(target(['수급자·차상위'], {}, { lowIncomeEligible: null }), '확인 필요');
});

test('a target is never rejected by a standard the notice does not state', () => {
  const target = (targetGroups, facts, fields, conditions) =>
    status('target', { targetGroups, ...facts }, couple(fields, conditions));
  const nineYears = { marriage_registered_on: '2017-12-01' };
  const born = (year) => ({ applicantBirthYear: year, partnerBirthYear: year });
  const openYears = { maxYears: null, includesEngaged: null, unmarriedRequired: null };
  assert.equal(target(['신혼부부'], { marriage: openYears }, nineYears), '확인 필요');
  assert.equal(target(['신혼부부'], { marriage: null }, nineYears), '확인 필요');
  assert.equal(target(['신혼부부'], {}, nineYears), '부적합');
  assert.equal(target(['청년'], { ageRange: null }, {}, born(1980)), '확인 필요');
  assert.equal(target(['고령자'], { ageRange: null }, {}, born(1965)), '확인 필요');
  const single = { marriage_status: 'other' };
  const until45 = { ageRange: { min: 19, max: 45 } };
  assert.equal(target(['청년'], until45, single, { applicantBirthYear: 1984 }), '적합');
  assert.equal(target(['청년'], until45, single, { applicantBirthYear: 1970 }), '부적합');
});

test('a supply type without an income or asset limit keeps the notice open', () => {
  const rich = couple({}, { assessedHouseholdIncomeKrw: 12_000_000, totalAssetsKrw: 9e8 });
  const income = [tier('신혼부부 특별공급 130% 이하', { 3: 7_000_000 }, 130)];
  const open = { ...tier('기준 없음(일반공급)', null, null), basis: null };
  assert.equal(status('income', { income }, rich), '부적합');
  assert.equal(status('income', { income: [...income, open] }, rich), '확인 필요');
  const assets = [...lh.assets, asset('기준 없음(일반공급)', null, null)];
  assert.equal(status('assets', { assets }, rich), '확인 필요');
});

test('targets read children', () => {
  const child = (bornOn) => ({ bornOn });
  const target = (group, children, pregnant = false) =>
    status('target', { targetGroups: [group] }, couple({}, { children, pregnant }));
  assert.equal(target('신생아가구', [child('2025-02-01')]), '적합');
  assert.equal(target('신생아가구', [child('2024-12')]), '확인 필요');
  assert.equal(target('신생아가구', [child('2020-01-01')]), '부적합');
  assert.equal(target('신생아가구', [], true), '적합');
  assert.equal(target('신생아가구', undefined), '확인 필요');
  const three = [child('2015-01-01'), child('2017-01-01'), child('2020-01-01')];
  assert.equal(target('다자녀', three), '적합');
  assert.equal(target('다자녀', three.slice(1)), '확인 필요');
  assert.equal(target('다자녀', three.slice(2)), '부적합');
});

test('a required subscription account checks the number of payments', () => {
  const subscription = (conditions, required = true, minPayments = 6) =>
    status(
      'subscription',
      { subscriptionAccount: { required, minPayments } },
      couple({}, conditions),
    );
  const joined = (subscriptionPayments) => ({ hasHousingSubscription: true, subscriptionPayments });
  assert.equal(subscription(joined(6)), '적합');
  assert.equal(subscription(joined(5)), '부적합');
  assert.equal(subscription(joined(undefined)), '확인 필요');
  assert.equal(subscription({ hasHousingSubscription: false }), '부적합');
  assert.equal(subscription(joined(5), null), '확인 필요');
  assert.equal(subscription(joined(5), false), undefined);
});

test('reasons name the value that was compared', () => {
  assert.equal(item('income', {}, couple()).reason, '3인 기준 월 571만 7,900원 이하');
  const reason = (years) =>
    item('age', { ageRange: { min: 19, max: 39 } }, couple({}, years)).reason;
  assert.match(reason({ applicantBirthYear: 1970 }), /^태어난 해를 모두 저장하지 않았어요/);
  assert.match(reason({ applicantBirthYear: 1986, partnerBirthYear: 1986 }), /^생일에 따라/);
});

test('an exemption for welfare households is not a tier for everyone', () => {
  const label = '기준 없음(수급자·지원대상 한부모가족·차상위계층, 예비신혼부부 제외)';
  const facts = {
    income: [...lh.income, { ...tier(label, null, null), basis: null }],
    assets: [...lh.assets, asset(label, null, null)],
  };
  const over = { assessedHouseholdIncomeKrw: 6_000_000, totalAssetsKrw: 9e8 };
  assert.equal(status('income', facts, couple()), '적합');
  assert.equal(status('assets', facts, couple()), '적합');
  assert.equal(status('income', facts, couple({}, over)), '부적합');
  assert.equal(status('assets', facts, couple({}, over)), '부적합');
  const recipient = couple({}, { ...over, lowIncomeEligible: true });
  assert.equal(status('income', facts, recipient), '확인 필요');
  assert.equal(status('assets', facts, recipient), '확인 필요');
});

test('saved youth answers decide student and youth targets without guessing', () => {
  const target = (targetGroups, profile, facts = {}) =>
    assessHousingNotice(
      { ...lh, targetGroups, ...facts },
      { ...empty, ...profile },
      youthAsOf,
    ).items.find((entry) => entry.key === 'target')?.status;
  const student = {
    ...singleYouth,
    housing_conditions: { ...singleYouth.housing_conditions, employmentStatus: 'student' },
  };
  assert.equal(target(['대학생'], student), '적합');
  assert.equal(target(['대학생'], singleYouth), '확인 필요');
  assert.equal(target(['청년'], singleYouth, { ageRange: { min: 19, max: 39 } }), '적합');
  assert.equal(target(['청년'], singleOlder, { ageRange: { min: 19, max: 39 } }), '부적합');
  assert.equal(target(['신혼부부'], singleYouth), '부적합');
});

test('a stale partner birth year never counts for a single user', () => {
  const stale = {
    ...singleOlder,
    housing_conditions: { ...singleOlder.housing_conditions, partnerBirthYear: 1998 },
  };
  const { items } = assessHousingNotice(
    { ...lh, targetGroups: ['청년'], ageRange: { min: 19, max: 39 } },
    { ...empty, ...stale },
    youthAsOf,
  );
  assert.equal(items.find((entry) => entry.key === 'target')?.status, '부적합');
});

test('a notice without details is judged on its catalog region', () => {
  const dobong = { ...empty, desired_regions: ['서울특별시|도봉구'] };
  const gimpo = assessHousingNotice(null, dobong, asOf, ['경기도 김포시']);
  assert.equal(gimpo.status, '부적합');
  assert.deepEqual(
    gimpo.items.map(({ key, status }) => [key, status]),
    [['region', '부적합']],
  );
  // 지역이 맞거나 세부 지역을 모르면 상세가 정리될 때까지 확인 필요로 둔다
  for (const regions of [['서울특별시 도봉구'], ['서울특별시'], []]) {
    assert.deepEqual(assessHousingNotice(null, dobong, asOf, regions), {
      status: '확인 필요',
      items: [],
    });
  }
  assert.deepEqual(assessHousingNotice(null, empty, asOf, ['경기도 김포시']), {
    status: '확인 필요',
    items: [],
  });
});
