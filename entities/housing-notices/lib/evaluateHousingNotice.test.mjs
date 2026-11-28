import assert from 'node:assert/strict';
import test from 'node:test';

import { housingNoticeRules } from '../model/housingNoticeRules.ts';
import { Eligibility, evaluateHousingNotice } from './evaluateHousingNotice.ts';
import { getNoticeRuleAvailability } from './getApplicationStatus.ts';

const rent = housingNoticeRules['rent-21590'];
const sale = housingNoticeRules['sale-1505'];
const rentalHousehold = {
  family: 'married',
  marriedOn: '2019-11-19',
  newborn: false,
  childUnderSeven: false,
  dependentChildren: 0,
  supportedSingleParent: false,
  homeless: true,
  applicantEligible: true,
  noRestrictions: true,
  householdSize: 2,
  monthlyIncome: 4_693_016,
  dualIncome: false,
  relief: 0,
  benefit: 'none',
  assets: 345_000_000,
  car: 45_420_000,
  payments: 12,
  residenceProvince: '경기도',
  residenceDistrict: '고양시',
  districtSince: '2022-11',
  disability: false,
  senior: false,
};

test('rental income is inclusive and zero is a known income', () => {
  const evaluate = (monthlyIncome) =>
    evaluateHousingNotice(rent, null, { ...rentalHousehold, monthlyIncome })[0];
  assert.equal(evaluate(4_693_016).status, Eligibility.MET);
  assert.equal(evaluate(4_693_017).status, Eligibility.UNMET);
  assert.equal(evaluate(0).status, Eligibility.MET);
  assert.equal(evaluate(undefined).status, Eligibility.UNKNOWN);
});

test('rental withholds rank when first priority is unknown and totals when an item is unknown', () => {
  const facts = { ...rentalHousehold, newborn: undefined, disability: undefined };
  const route = evaluateHousingNotice(rent, null, facts).find((row) =>
    row.region.endsWith('고양시'),
  );
  assert.equal(route.status, Eligibility.MET);
  assert.equal(route.rank, null);
  assert.equal(route.selection[0].total, null);
  assert.equal(route.selection[0].scores.find((score) => score.key === 'localResidency').points, 2);
});

test('a month spanning an anniversary leaves the residence score unknown', () => {
  const evaluate = (districtSince) =>
    evaluateHousingNotice(rent, null, { ...rentalHousehold, districtSince }).find((row) =>
      row.region.endsWith('고양시'),
    );
  assert.equal(evaluate('2022-11').selection[0].total, 4);
  assert.equal(evaluate('2022-11').rank, 3);
  assert.equal(evaluate('2023-11').selection[0].scores[3].points, null);
  assert.equal(evaluate('2023-11-19').selection[0].scores[3].points, 2);
  assert.equal(evaluate('2023-11-20').selection[0].scores[3].points, 1);
});

test('sale distinguishes application windows and scored stages from the lottery', () => {
  const [advance, fresh] = evaluateHousingNotice(sale, null, {
    ...rentalHousehold,
    family: 'prospective',
    canRegisterMarriage: true,
    advanceWinner: false,
    saleResidenceEligible: true,
    subscriptionSixMonths: true,
    provinceSince: '2023-10',
    homelessScoreSince: 'none',
    monthlyIncome: 5_273_634,
  });
  assert.equal(advance.status, Eligibility.UNMET);
  assert.equal(advance.period.opensOn, '2026-11-16');
  assert.equal(fresh.period.opensOn, '2026-11-23');
  assert.equal(fresh.status, Eligibility.MET);
  assert.deepEqual(
    fresh.selection.map((stage) => stage.total),
    [8, 5, null],
  );
  assert.equal(fresh.selection[2].method, '추첨');
});

test('the published version must match and closed routes are suppressed', () => {
  const notice = {
    slug: rent.slug,
    pdfUrl: rent.pdfUrl,
    pdfHash: rent.pdfHash,
    pdfStatus: 'parsed',
  };
  const before = Date.parse('2026-11-28T03:00:00Z');
  assert.equal(getNoticeRuleAvailability(rent, notice, before), 'available');
  for (const pdfStatus of ['correction_pending', 'cancelled', 'unavailable']) {
    assert.notEqual(getNoticeRuleAvailability(rent, { ...notice, pdfStatus }, before), 'available');
  }
  assert.equal(getNoticeRuleAvailability(rent, { ...notice, pdfHash: 'old' }, before), 'version');
  assert.equal(getNoticeRuleAvailability(rent, undefined, before), 'version');
  assert.equal(getNoticeRuleAvailability(rent, notice, Date.parse('2026-12-04')), 'closed');
});

test('a stored first-of-month date remains a month and cannot confirm an anniversary', () => {
  const profile = {
    marriage_status: 'married',
    applicant_residence_province: '경기도',
    applicant_residence_district: '고양시',
    applicant_residence_since: '2023-11-01',
  };
  const input = { ...rentalHousehold, confirmProfile: true };
  delete input.districtSince;
  const getScore = (answers) =>
    evaluateHousingNotice(rent, profile, answers).find((row) => row.region.endsWith('고양시'))
      .selection[0].scores[3].points;
  assert.equal(getScore(input), null);
  assert.equal(getScore({ ...input, districtSince: '2023-11-01' }), 2);
  assert.equal(getScore({ ...input, confirmProfile: false }), null);
});

test('rental income and asset exemption excludes prospective newlyweds', () => {
  const input = { ...rentalHousehold, benefit: 'recipient', monthlyIncome: 50_000_000 };
  assert.equal(evaluateHousingNotice(rent, null, input)[0].status, Eligibility.MET);
  assert.equal(
    evaluateHousingNotice(rent, null, {
      ...input,
      family: 'prospective',
      canRegisterMarriage: true,
    })[0].status,
    Eligibility.UNMET,
  );
});

test('sale childbirth adjustment raises caps, and high dual income can qualify for lottery only', () => {
  const facts = {
    ...rentalHousehold,
    family: 'prospective',
    canRegisterMarriage: true,
    advanceWinner: false,
    saleResidenceEligible: true,
    subscriptionSixMonths: true,
    dualIncome: true,
    relief: 1,
    assets: 397_000_000,
    monthlyIncome: 15_820_902,
  };
  const fresh = evaluateHousingNotice(sale, null, facts)[1];
  assert.equal(fresh.status, Eligibility.MET);
  assert.deepEqual(
    fresh.selection.map(({ status }) => status),
    [Eligibility.UNMET, Eligibility.UNMET, Eligibility.MET],
  );
  assert.equal(
    evaluateHousingNotice(sale, null, { ...facts, monthlyIncome: facts.monthlyIncome + 1 })[1]
      .status,
    Eligibility.UNMET,
  );
});

test('sale advance winners can use the new application route after waiving their reservation', () => {
  const facts = {
    ...rentalHousehold,
    family: 'prospective',
    canRegisterMarriage: true,
    advanceWinner: true,
    advanceHomeless: true,
    advanceResidence: true,
    advanceWaived: false,
    saleResidenceEligible: true,
    subscriptionSixMonths: true,
  };
  assert.deepEqual(
    evaluateHousingNotice(sale, null, facts).map(({ status }) => status),
    [Eligibility.MET, Eligibility.UNMET],
  );
  assert.equal(
    evaluateHousingNotice(sale, null, { ...facts, advanceWaived: true })[1].status,
    Eligibility.MET,
  );
});

test('single parents use the single-income lottery cap even if spouse income is checked', () => {
  const [, fresh] = evaluateHousingNotice(sale, null, {
    ...rentalHousehold,
    family: 'singleParent',
    childUnderSeven: true,
    advanceWinner: false,
    saleResidenceEligible: true,
    subscriptionSixMonths: true,
    dualIncome: true,
    monthlyIncome: 12_000_000,
  });
  assert.equal(fresh.status, Eligibility.UNMET);
});

test('a recorded, still-current rental marriage establishes the household type, while other historical facts remain unknown', () => {
  const result = evaluateHousingNotice(rent, {
    marriage_status: 'married',
    marriage_registered_on: '2025-11-19',
    household_size: 2,
    applicant_monthly_income_krw: 0,
  })[0];
  assert.equal(result.conditions[0].status, Eligibility.MET);
  assert.equal(result.status, Eligibility.UNKNOWN);
  assert.equal(
    result.conditions.find((item) => item.label === '세대 월평균소득').status,
    Eligibility.UNKNOWN,
  );
});

test('sale regional allocation requires a confirmed group and records all three shares', () => {
  const facts = {
    ...rentalHousehold,
    family: 'prospective',
    canRegisterMarriage: true,
    advanceWinner: false,
    saleResidenceEligible: true,
    subscriptionSixMonths: true,
  };
  const assess = (answers) => evaluateHousingNotice(sale, null, { ...facts, ...answers })[1];
  assert.deepEqual(
    assess({}).regionalAllocation.groups.map(({ share }) => share),
    [30, 20, 50],
  );
  assert.equal(assess({}).regionalAllocation.eligibleShare, null);
  assert.equal(assess({ saleRegionPriority: 'gyeonggi' }).regionalAllocation.eligibleShare, 20);
  assert.equal(assess({ canRegisterMarriage: false }).status, Eligibility.UNMET);
});
