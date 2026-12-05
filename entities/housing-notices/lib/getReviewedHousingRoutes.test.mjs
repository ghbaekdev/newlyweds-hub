import assert from 'node:assert/strict';
import test from 'node:test';

import { getPublicHousingGuide, getReviewedHousingRoutes } from './getReviewedHousingRoutes.ts';
import { matchHousingRoutes, MatchStatus } from './matchHousingRoutes.ts';

const wolam = {
  pdfStatus: 'parsed',
  pdfHash: 'b0a420368942c2168e9d01c92634ee32c602fea1b458c4f5884942e92723d9a7',
  pdfUrl: 'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=69558849',
  officialUrl:
    'https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=2015122300021137',
};
const reviewed = {
  matchVersion: wolam.pdfHash,
  family: 'yes',
  homeless: 'yes',
  income: 'yes',
  assets: 'yes',
  restrictions: 'yes',
  subscription: 'yes',
  local: 'no',
};
const date = Date.parse('2026-12-08T12:00:00+09:00');

test('public guide exposes reviewed rental terms, eligibility sources and dates without a profile', () => {
  const guide = getPublicHousingGuide(wolam);
  assert.equal(guide.routes.length, 4);
  const general = guide.routes.find(({ id }) => id === 'standard-general');
  assert.equal(general.period.closesOn, '2026-12-10');
  assert.equal(
    general.conditions.find(({ key }) => key === 'income').href,
    wolam.pdfUrl + '#page=6',
  );
  assert.deepEqual(
    [general.options[0].depositKrw, general.options[0].monthlyRentKrw, general.options[0].href],
    [130000000, 562250, wolam.pdfUrl + '#page=3'],
  );
  assert.equal(Object.hasOwn(general.conditions[0], 'status'), false);
  assert.equal(getPublicHousingGuide({ ...wolam, pdfHash: 'replacement' }), undefined);
});

test('Wolam keeps the eight housing types, three explicit cost rows and eligibility scopes', () => {
  const { routes } = getReviewedHousingRoutes(wolam, null, { ...reviewed, accessibility: 'no' });
  const general = routes.find((route) => route.id === 'standard-general');
  const accessible = routes.find((route) => route.id === 'accessible-general');
  assert.equal(general.options.length, 18);
  assert.equal(accessible.options.length, 6);
  const match = matchHousingRoutes(
    routes,
    ['경기도|의왕시'],
    { deposit: 197000000, monthlyRent: 227250 },
    date,
    true,
  );
  assert.equal(match.status, MatchStatus.ELIGIBLE);
  assert.equal(match.option.id, 'A-1-55A-1');
  assert.equal(match.option.page, 3);
  assert.equal(match.route.id, 'standard-general');
  const insufficient = matchHousingRoutes(
    routes,
    ['경기도|의왕시'],
    { deposit: 22000000, monthlyRent: 227250 },
    date,
    true,
  );
  assert.equal(insufficient.status, MatchStatus.UNKNOWN);
  assert.equal(insufficient.option, undefined);
});

test('withdraws approved rules for a replacement PDF, unknown version or different recruitment', () => {
  for (const notice of [
    undefined,
    { ...wolam, pdfHash: 'corrected' },
    { ...wolam, pdfStatus: 'correction_pending' },
    { ...wolam, resolvedOfficialUrl: wolam.officialUrl.replace('21137', '21138') },
    { ...wolam, pdfStatus: 'cancelled' },
  ])
    assert.equal(getReviewedHousingRoutes(notice, null, reviewed), undefined);
  const { routes } = getReviewedHousingRoutes(wolam, null, { ...reviewed, matchVersion: 'old' });
  assert.equal(
    matchHousingRoutes(routes, ['경기도|의왕시'], {}, date, true).status,
    MatchStatus.UNKNOWN,
  );
});

test('Maeip keeps reduced and regular rents paired with each listed deposit', () => {
  const hash = 'e74cbd508350af6334be29d8c8b2635040f78e68fba5b51f4d92ca754cac93c6';
  const notice = {
    ...wolam,
    pdfHash: hash,
    officialUrl: wolam.officialUrl.replace('21137', '21134'),
  };
  const { routes } = getReviewedHousingRoutes(notice, null, {}, ['경기도|의정부시']);
  assert.equal(routes.length, 2);
  assert.deepEqual(
    routes.map(({ options: [o] }) => [o.id, o.depositKrw, o.monthlyRentKrw]),
    [
      ['1', 17380000, 301720],
      ['1', 17380000, 416020],
    ],
  );
  assert.equal(
    routes.every(({ options }) => options.length === 8),
    true,
  );
});

test('compares confirmed two-person income at the inclusive limit and keeps exceptions open', () => {
  const { income, ...otherAnswers } = reviewed;
  assert.equal(income, 'yes');
  const profile = {
    household_size: 2,
    applicant_monthly_income_krw: 6452897,
    partner_monthly_income_krw: 0,
  };
  const check = (candidate, confirmed) => {
    const result = getReviewedHousingRoutes(wolam, candidate, {
      ...otherAnswers,
      profileIncome: confirmed,
    });
    return result.routes[0].conditions.find(({ key }) => key === 'income').status;
  };
  assert.equal(check(profile, 'yes'), MatchStatus.ELIGIBLE);
  assert.equal(check(profile, undefined), MatchStatus.UNKNOWN);
  assert.equal(check({ ...profile, partner_monthly_income_krw: null }, 'yes'), MatchStatus.UNKNOWN);
  assert.equal(
    check({ ...profile, applicant_monthly_income_krw: 6452898 }, 'yes'),
    MatchStatus.UNKNOWN,
  );
  assert.equal(
    check({ ...profile, partner_monthly_income_krw: 1173254 }, 'yes'),
    MatchStatus.ELIGIBLE,
  );
});

test('uses saved household conditions for reviewed routes without per-notice re-entry', () => {
  const profile = {
    marriage_status: 'married',
    marriage_registered_on: '2023-01-15',
    household_size: 3,
    housing_conditions: {
      householdHomeOwnership: 'not_owned',
      assessedHouseholdIncomeKrw: 8168429,
      dualIncome: false,
      totalAssetsKrw: 345000000,
      hasVehicle: false,
      accessibleHousingEligible: false,
      hasHousingSubscription: true,
    },
  };
  const { routes } = getReviewedHousingRoutes(wolam, profile);
  const general = routes.find(({ id }) => id === 'standard-general');
  const accessible = routes.find(({ id }) => id === 'accessible-general');
  for (const key of ['family', 'homeless', 'income', 'assets', 'subscription'])
    assert.equal(
      general.conditions.find((condition) => condition.key === key).status,
      MatchStatus.ELIGIBLE,
    );
  assert.equal(
    accessible.conditions.find(({ key }) => key === 'accessibility').status,
    MatchStatus.INELIGIBLE,
  );
  assert.equal(
    general.conditions.find(({ key }) => key === 'restrictions').status,
    MatchStatus.UNKNOWN,
  );
});
