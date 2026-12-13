import assert from 'node:assert/strict';
import test from 'node:test';

import { saleSearchParams } from './saleSearchParams.ts';

const keep = (input) => Object.fromEntries(saleSearchParams(new URLSearchParams(input)));

test('keeps the filters of the sale list', () => {
  const view = {
    region: '전남광주통합특별시',
    kind: '신혼희망타운',
    status: '마감',
    newlywed: 'on',
    sort: 'deadline',
  };
  assert.deepEqual(keep({ q: '  트리븐  가흥 ', ...view, tenure: '전세' }), {
    q: '트리븐 가흥',
    ...view,
  });
});

test('unknown filter values mean no filter', () => {
  assert.deepEqual(
    keep({
      region: '서울',
      kind: '임대',
      status: '접수 일정 확인 필요',
      newlywed: 'yes',
      sort: 'x',
    }),
    {},
  );
  assert.deepEqual(keep({ region: '경기도|고양시' }), {});
  assert.deepEqual(keep({ region: 'toString' }), {});
});
