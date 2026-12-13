import assert from 'node:assert/strict';
import test from 'node:test';

import {
  married,
  prospective,
  singleOlder,
  singleYouth,
} from '../../household-profiles/lib/testProfiles.fixture.mjs';
import { findBenefitCandidates, housingBenefitContext } from './personalizedBenefits.ts';

const item = (id, level, sido, sigungu, category = 'health_checkup') => ({
  service_id: id,
  level,
  sido,
  sigungu,
  category,
  relevance: 'includes',
});

const benefits = [
  item('national', 'national', null, null, 'housing_rent'),
  item('first', 'sigungu', '경기도', '하남시'),
  item('second', 'sigungu', '서울특별시', '마포구'),
  item('elsewhere', 'sigungu', '경기도', '파주시'),
  item('local-rent', 'sigungu', '경기도', '파주시', 'housing_rent'),
];

test('includes both confirmed addresses and keeps their household roles', () => {
  const result = findBenefitCandidates(benefits, {
    mode: 'current',
    profile: {
      applicant_residence_province: '경기도',
      applicant_residence_district: '하남시',
      partner_residence_province: '서울특별시',
      partner_residence_district: '마포구',
    },
  });
  assert.deepEqual(
    result.map(({ benefit, addressRoles }) => [benefit.service_id, addressRoles]),
    [
      ['national', []],
      ['first', ['applicant']],
      ['second', ['partner']],
    ],
  );
});

test('one complete address and a province without a district cannot imply a city match', () => {
  const result = findBenefitCandidates(benefits, {
    mode: 'current',
    profile: {
      applicant_residence_province: '경기도',
      applicant_residence_district: '하남시',
      partner_residence_province: '서울특별시',
    },
  });
  assert.deepEqual(
    result.map(({ benefit }) => benefit.service_id),
    ['national', 'first'],
  );
  assert.deepEqual(
    findBenefitCandidates(benefits, { mode: 'current' }).map(({ benefit }) => benefit.service_id),
    ['national'],
  );
});

test('moving shows the destination candidate without inferring current residency', () => {
  const result = findBenefitCandidates(benefits, { mode: 'move', region: '경기도|파주시' });
  assert.deepEqual(
    result.map(({ benefit }) => benefit.service_id),
    ['national', 'elsewhere', 'local-rent'],
  );
  assert.deepEqual(result[1].addressRoles, []);
});

test('an unselected supply region does not join local benefits across regions', () => {
  const context = housingBenefitContext(
    {
      unverified: false,
      notice: {
        slug: 'rent-1',
        kind: '임대',
        regions: ['경기도 파주시', '경기도 하남시', '경기도'],
        supplyType: '매입임대',
        startsOn: '2026-11-01',
        endsOn: '2026-11-30',
      },
    },
    '',
    '',
    Date.parse('2026-11-28T10:00:00+09:00'),
  );
  assert.deepEqual(
    context.regions.map(({ value }) => value),
    ['경기도|파주시', '경기도|하남시'],
  );
  assert.equal(context.region, '');
  assert.deepEqual(
    findBenefitCandidates(benefits, context).map(({ benefit }) => benefit.service_id),
    ['national'],
  );
});

test('a past housing notice remains reference-only with its confirmed region', () => {
  const context = housingBenefitContext(
    {
      unverified: false,
      notice: {
        slug: 'rent-1',
        kind: '임대',
        regions: ['경기도 파주시'],
        supplyType: '매입임대',
        endsOn: '2026-11-01',
      },
    },
    '',
    '',
    Date.parse('2026-11-28T10:00:00+09:00'),
  );
  assert.equal(context.referenceOnly, true);
  assert.equal(context.region, '경기도|파주시');
});

test('a public contract option must be selected before its deposit is used', () => {
  const notice = {
    unverified: false,
    notice: {
      slug: 'rent-1',
      kind: '임대',
      regions: ['경기도 파주시'],
      supplyType: '임대',
      startsOn: '2026-11-01',
      endsOn: '2026-11-30',
      pdfStatus: 'parsed',
      housingCostOptions: [
        { id: 'a', region: '경기도|파주시', label: '44A', kind: 'rental', depositKrw: 200_000_000 },
        { id: 'b', region: '경기도|파주시', label: '44B', kind: 'rental', depositKrw: 320_000_000 },
      ],
    },
  };
  const now = Date.parse('2026-11-28T10:00:00+09:00');
  assert.equal(housingBenefitContext(notice, '', '', now).property.depositKrw, undefined);
  assert.equal(housingBenefitContext(notice, '', 'b', now).property.depositKrw, 320_000_000);
});

test('organized facts replace the catalog region and period', () => {
  const notice = {
    kind: '임대',
    regions: ['경기도 의정부시', '경기도 파주시'],
    startsOn: '2026-11-01',
    endsOn: '2026-11-05',
    pdfStatus: 'parsed',
  };
  const facts = {
    regions: [{ sido: '경기도', sigungu: '파주시' }],
    application: { opensAt: '2026-11-20T10:00', closesAt: '2026-11-30T16:00' },
  };
  const now = Date.parse('2026-11-28T10:00:00+09:00');
  const context = housingBenefitContext({ notice, facts, unverified: false }, '', '', now);
  assert.equal(context.region, '경기도|파주시');
  assert.equal(context.referenceOnly, false);
  assert.equal(context.unverified, false);
  assert.equal(
    housingBenefitContext({ notice, facts, unverified: true }, '', '', now).unverified,
    true,
  );
});

test('a loan that supports both purchase and lease appears for either supply kind', () => {
  const loan = {
    ...item('mixed', 'national', null, null, 'housing_loan'),
    name: '신혼부부 주택 매입/전세자금 대출이자 지원',
  };
  const deposit = {
    ...item('lease-only', 'national', null, null, 'housing_loan'),
    name: '신혼부부 임대보증금 지원사업',
  };
  const context = { mode: 'notice', region: '울산광역시|울주군', property: {} };
  assert.deepEqual(
    findBenefitCandidates([loan, deposit], context, '분양').map(
      ({ benefit }) => benefit.service_id,
    ),
    ['mixed'],
  );
  assert.deepEqual(
    findBenefitCandidates([loan, deposit], context, '임대').map(
      ({ benefit }) => benefit.service_id,
    ),
    ['mixed', 'lease-only'],
  );
});

test('a cancelled notice is reference-only even with a future application date', () => {
  const context = housingBenefitContext(
    {
      unverified: false,
      notice: {
        kind: '임대',
        regions: ['경기도 의정부시'],
        startsOn: '2026-12-01',
        endsOn: '2026-12-03',
        pdfStatus: 'cancelled',
      },
    },
    '',
    '',
    Date.parse('2026-11-28T10:00:00+09:00'),
  );
  assert.equal(context.referenceOnly, true);
  assert.equal(context.cancelled, true);
});

const audiencePool = [
  { ...item('newlywed-core', 'national', null, null), relevance: 'core', youth_relevance: null },
  { ...item('shared', 'national', null, null), relevance: 'core', youth_relevance: 'includes' },
  { ...item('general', 'national', null, null), relevance: 'includes', youth_relevance: null },
  { ...item('youth-only', 'national', null, null), relevance: null, youth_relevance: 'core' },
  {
    ...item('youth-noise', 'national', null, null),
    relevance: null,
    youth_relevance: 'incidental',
  },
];
const ids = (profile) =>
  findBenefitCandidates(audiencePool, { mode: 'current', profile }).map(
    ({ benefit }) => benefit.service_id,
  );

test('single users lose only newlywed-only benefits', () => {
  assert.deepEqual(ids(singleYouth), ['shared', 'general', 'youth-only']);
  assert.deepEqual(ids(singleOlder), ['shared', 'general', 'youth-only']);
});

test('couples and unsaved status keep every audience', () => {
  for (const profile of [prospective, married, { ...married, marriage_status: null }])
    assert.deepEqual(ids(profile), ['newlywed-core', 'shared', 'general', 'youth-only']);
});
