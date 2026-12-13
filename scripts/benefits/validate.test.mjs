import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { validateNormalized } from './validate.mjs';

const existing = JSON.parse(readFileSync('data/benefits.normalized.json', 'utf8'));
const validRow = structuredClone(existing[0]);

test('accepts existing rows without youth_relevance', () => {
  assert.deepEqual(validateNormalized(existing), []);
});

test('rejects a row with no audience and an unknown category', () => {
  const errors = validateNormalized([
    { ...validRow, relevance: null, youth_relevance: null, category: 'travel' },
  ]);
  assert.equal(errors.length, 2);
});

test('rejects duplicate ids and malformed youth eligibility', () => {
  const youthRow = {
    ...validRow,
    relevance: null,
    youth_relevance: 'core',
    eligibility: { ...validRow.eligibility, youth: { employment: ['pilot'], sme_required: 'yes' } },
  };
  const errors = validateNormalized([youthRow, youthRow]);
  assert.equal(errors.length, 5); // 행마다 youth 오류 2건 + 중복 1건
});

test('accepts a well-formed youth row', () => {
  const row = {
    ...validRow,
    relevance: null,
    youth_relevance: 'core',
    eligibility: {
      ...validRow.eligibility,
      youth: {
        independent_required: null,
        parent_income_max_median_pct: 100,
        employment: ['job_seeking'],
        sme_required: false,
      },
    },
  };
  assert.deepEqual(validateNormalized([row]), []);
});

function withEligibility(patch) {
  return { ...validRow, eligibility: { ...validRow.eligibility, ...patch } };
}

test('rejects residency and age scope values outside both/either/applicant', () => {
  const errors = validateNormalized([
    withEligibility({
      residency: { required: true, scope: '고흥군', min_months: null, text: '고흥군' },
      age: { min: 19, max: 39, scope: '대표자' },
    }),
  ]);
  assert.equal(errors.length, 2);
  assert.ok(errors.some((e) => e.includes('residency.scope')));
  assert.ok(errors.some((e) => e.includes('age.scope')));
});

test('accepts null and allowed scope values', () => {
  const row = withEligibility({
    residency: { required: true, scope: 'either', min_months: null, text: null },
    age: { min: 19, max: 39, scope: null },
  });
  assert.deepEqual(validateNormalized([row]), []);
});

test('rejects invalid deadline_type, income kind and review confidence', () => {
  const row = {
    ...withEligibility({ income: { ...validRow.eligibility.income, kind: 'percent' } }),
    application: { ...validRow.application, deadline_type: 'rolling' },
    review: { ...validRow.review, confidence: 'certain' },
  };
  const errors = validateNormalized([row]);
  assert.equal(errors.length, 3);
});

test('requires sido and sigungu names for sigungu level rows and known sido names', () => {
  const noRegion = { ...validRow, level: 'sigungu', sido: null, sigungu: null };
  assert.equal(validateNormalized([noRegion]).length, 1);
  const unknownSido = { ...validRow, level: 'sido', sido: '광주광역시', sigungu: null };
  assert.equal(validateNormalized([unknownSido]).length, 1);
  const ok = { ...validRow, level: 'sigungu', sido: '경기도', sigungu: '양주시' };
  assert.deepEqual(validateNormalized([ok]), []);
});
