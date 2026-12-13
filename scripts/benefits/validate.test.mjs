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
