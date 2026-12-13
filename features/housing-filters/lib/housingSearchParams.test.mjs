import assert from 'node:assert/strict';
import test from 'node:test';

import { housingConditionPath, housingSearchParams } from './housingSearchParams.ts';

const keep = (input) => Object.fromEntries(housingSearchParams(new URLSearchParams(input)));

test('keeps public filters and strips private fields from detail and return URLs', () => {
  const view = {
    region: '서울특별시|강서구',
    tenure: '전세',
    target: '신혼부부',
    status: '접수 중',
    sort: 'deadline',
    conditions: 'on',
  };
  assert.deepEqual(
    keep({ q: '  서울  강서 ', ...view, deposit: '0', housing_conditions: 'x', next: '/my-page' }),
    { q: '서울 강서', ...view },
  );
});

test('an old bookmark opens the default list', () => {
  assert.deepEqual(
    keep({
      conditions: 'off',
      assessment: '확인 필요',
      includeIneligible: 'yes',
      supplyType: '행복주택',
      supplier: 'LH',
      kind: '임대',
      applicationStatus: '접수 중',
      route: 'a',
      version: 'b',
      option: 'c',
      sort: 'conditions',
    }),
    {},
  );
});

test('unknown filter values mean no filter', () => {
  assert.deepEqual(
    keep({ tenure: '반전세', status: '접수 종료', target: '아무나', region: 'all', sort: 'x' }),
    {},
  );
});

test('the rental list has no sale filter', () => {
  assert.deepEqual(keep({ tenure: '분양' }), {});
});

test('the condition form remembers the list it came from', () => {
  assert.equal(
    housingConditionPath(new URLSearchParams({ tenure: '전세', route: 'a' })),
    `/my-page/conditions?tenure=${encodeURIComponent('전세')}&from=housing`,
  );
});
