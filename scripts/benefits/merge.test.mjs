import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { mergeAndValidate, mergeNormalized, mergeSources, serializeData } from './merge.mjs';

test('keeps existing sources byte for byte and reports changed hashes', () => {
  const old = { service_id: 'a', source_hash: 'old', 서비스명: '기존' };
  const { sources, added, changed, kept } = mergeSources(
    [old],
    [
      { ...old, 서비스명: '바뀜' },
      { service_id: 'b', source_hash: 'x' },
    ],
  );
  assert.deepEqual(sources[0], old);
  assert.deepEqual(added, ['b']);
  assert.deepEqual(changed, ['a']);
  assert.deepEqual(kept, ['a']);
  assert.equal(sources.length, 2);
});

test('only adds youth fields to an existing normalized benefit', () => {
  const old = {
    service_id: 'a',
    relevance: 'core',
    category: 'housing_loan',
    eligibility: { age: { min: 19 } },
  };
  const [row] = mergeNormalized(
    [old],
    [
      [
        {
          service_id: 'a',
          relevance: null,
          category: 'other',
          youth_relevance: 'includes',
          eligibility: { youth: { sme_required: true } },
        },
      ],
    ],
  );
  assert.equal(row.relevance, 'core');
  assert.equal(row.category, 'housing_loan');
  assert.equal(row.youth_relevance, 'includes');
  assert.deepEqual(row.eligibility, { age: { min: 19 }, youth: { sme_required: true } });
});

test('appends new normalized ids and does not mutate the input', () => {
  const old = { service_id: 'a', relevance: 'core', eligibility: {} };
  const fresh = {
    service_id: 'b',
    relevance: null,
    youth_relevance: 'core',
    eligibility: { youth: {} },
  };
  const rows = mergeNormalized([old], [[fresh]]);
  assert.deepEqual(
    rows.map((r) => r.service_id),
    ['a', 'b'],
  );
  assert.deepEqual(rows[1], fresh);
  assert.equal(old.youth_relevance, undefined);
});

test('a no-op merge writes data/benefits.sources.json back byte for byte', () => {
  const file = readFileSync('data/benefits.sources.json', 'utf8');
  const { sources } = mergeSources(JSON.parse(file), []);
  assert.equal(serializeData(sources), file);
});

test('a no-op merge writes data/benefits.normalized.json back byte for byte', () => {
  const file = readFileSync('data/benefits.normalized.json', 'utf8');
  assert.equal(serializeData(mergeNormalized(JSON.parse(file), [])), file);
});

test('refuses to merge a batch that fails validation', () => {
  const existing = JSON.parse(readFileSync('data/benefits.normalized.json', 'utf8'));
  const bad = structuredClone(existing[0]);
  bad.service_id = 'bad-1';
  bad.eligibility.residency = { required: true, scope: '고흥군', min_months: null, text: null };
  assert.throws(() => mergeAndValidate(existing, [[bad]]), /residency\.scope/);
  assert.doesNotThrow(() => mergeAndValidate(existing, [[]]));
});

test('does not report a changed id when only the hash algorithm differs', () => {
  const old = { service_id: 'a', source_hash: 'old', 서비스명: '기존', 지원대상: null };
  const { changed, kept } = mergeSources([old], [{ ...old, source_hash: 'other-algorithm' }]);
  assert.deepEqual(changed, []);
  assert.deepEqual(kept, ['a']);
});
