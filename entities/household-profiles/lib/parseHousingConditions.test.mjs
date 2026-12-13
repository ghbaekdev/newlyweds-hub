import assert from 'node:assert/strict';
import test from 'node:test';

import { parseHousingConditions } from './parseHousingConditions.ts';

test('answers saved under removed keys are read in the current shape', () => {
  for (const [saved, expected] of [
    [{ benefitRecipient: false, nearPovertyEligible: true }, { lowIncomeEligible: true }],
    [
      { benefitRecipient: false, nearPovertyEligible: false, singleParent: true },
      { lowIncomeEligible: false },
    ],
    [{ benefitRecipient: false }, { lowIncomeEligible: null }],
    [{ supportedSingleParent: true }, { lowIncomeEligible: true }],
    [{ lowIncomeEligible: false, benefitRecipient: true }, { lowIncomeEligible: false }],
    [{ singleParent: false, accessibleHousingEligible: true }, {}],
    [
      { children: [{ bornOn: '2024-02-29', adoptedOn: null }], totalAssetsKrw: 0 },
      { children: [{ bornOn: '2024-02-29' }], totalAssetsKrw: 0 },
    ],
    [
      { depositCapKrw: 100_000_000, monthlyRentCapKrw: 500_000, pregnant: false },
      { pregnant: false },
    ],
    [{ children: [] }, { children: [] }],
  ])
    assert.deepEqual(parseHousingConditions(saved), expected, JSON.stringify(saved));
});

test('a child without a birth month is valid', () => {
  assert.deepEqual(parseHousingConditions({ children: [{ bornOn: null }] }), {
    children: [{ bornOn: null }],
  });
});

test('unknown keys and invalid values are still rejected', () => {
  assert.equal(parseHousingConditions({ surprise: 1 }), undefined);
  assert.equal(parseHousingConditions({ singleParent: true, totalAssetsKrw: -1 }), undefined);
  assert.equal(parseHousingConditions({ children: ['2024-01'] }), undefined);
});

test('an adopted child keeps an unknown birth month so a newborn notice is not newly rejected', () => {
  assert.deepEqual(
    parseHousingConditions({
      pregnant: false,
      children: [
        { bornOn: '2020-01-01', adoptedOn: '2026-06-01' },
        { bornOn: '2018-03', adoptedOn: null },
      ],
    }),
    { pregnant: false, children: [{ bornOn: null }, { bornOn: '2018-03' }] },
  );
});

test('accepts youth answers and rejects an SME answer for non-workers', () => {
  assert.deepEqual(
    parseHousingConditions({
      currentHousing: 'parents',
      employmentStatus: 'employed',
      smeEmployee: true,
    }),
    { currentHousing: 'parents', employmentStatus: 'employed', smeEmployee: true },
  );
  assert.equal(parseHousingConditions({ currentHousing: 'dorm' }), undefined);
  assert.equal(
    parseHousingConditions({ employmentStatus: 'student', smeEmployee: false }),
    undefined,
  );
  assert.equal(parseHousingConditions({ smeEmployee: 'yes' }), undefined);
  assert.deepEqual(parseHousingConditions({ employmentStatus: 'student', smeEmployee: null }), {
    employmentStatus: 'student',
    smeEmployee: null,
  });
  assert.deepEqual(parseHousingConditions({ employmentStatus: null, smeEmployee: false }), {
    employmentStatus: null,
    smeEmployee: false,
  });
});
