import assert from 'node:assert/strict';
import test from 'node:test';

import { audienceRelevance, isForAudience, isNewlywedOnly } from './benefitAudience.ts';

const row = (relevance, youth_relevance) => ({ relevance, youth_relevance });

test('overall relevance is the stronger of the two audiences', () => {
  assert.equal(audienceRelevance(row('includes', 'core'), null), 'core');
  assert.equal(audienceRelevance(row(null, 'incidental'), null), 'incidental');
  assert.equal(audienceRelevance(row(null, null), null), null);
  assert.equal(audienceRelevance(row('core', null), 'youth'), null);
});

test('audience membership needs core or includes', () => {
  assert.equal(isForAudience(row(null, 'includes'), 'youth'), true);
  assert.equal(isForAudience(row(null, 'incidental'), 'youth'), false);
  assert.equal(isForAudience(row('core', undefined), 'youth'), false); // 기존 행은 키가 없다
});

test('newlywed-only means core for newlyweds and not for youth', () => {
  assert.equal(isNewlywedOnly(row('core', null)), true);
  assert.equal(isNewlywedOnly(row('core', 'includes')), false);
  assert.equal(isNewlywedOnly(row('includes', null)), false);
});
