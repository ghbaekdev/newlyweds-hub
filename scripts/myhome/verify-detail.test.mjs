import assert from 'node:assert/strict';
import test from 'node:test';

import { verifyDetailRows } from './verify-detail.mjs';

const row = {
  page: 1,
  routeIds: ['general'],
  unit: '59A',
  audience: '일반공급',
  priceKrw: 520000000,
  paymentSchedule: null,
  evidence: '59A 일반공급 분양가 520,000,000원',
};

test('publishes only a unique locally supported amount and scope', () => {
  const pages = [{ number: 1, text: row.evidence }];
  const wrongScope = { ...row, audience: '우선공급' };
  assert.deepEqual(verifyDetailRows('saleTerms', [row, wrongScope], pages).accepted, [row]);
  assert.deepEqual(
    verifyDetailRows('saleTerms', [row], [{ number: 1, text: row.evidence.repeat(2) }]).accepted,
    [],
  );
});

test('conflicting values at the same scope are both withheld', () => {
  const other = {
    ...row,
    priceKrw: 530000000,
    evidence: '59A 일반공급 분양가 530,000,000원',
  };
  const result = verifyDetailRows(
    'saleTerms',
    [row, other],
    [{ number: 1, text: [row.evidence, other.evidence].join('\n') }],
  );
  assert.deepEqual(result.accepted, []);
  assert.equal(result.withheld, 2);
});

test('a general supply qualification retains the applicant group in its published text', () => {
  const evidence = '일반공급 신청자는 입주자저축에 가입해야 합니다.';
  const pages = [{ number: 1, text: evidence }];
  const qualification = {
    page: 1,
    routeIds: ['general'],
    householdType: 'other',
    category: 'subscription',
    condition: evidence,
    evidence,
  };
  assert.deepEqual(verifyDetailRows('qualification', [qualification], pages).accepted, [
    qualification,
  ]);
  assert.deepEqual(
    verifyDetailRows(
      'qualification',
      [{ ...qualification, condition: '입주자저축에 가입해야 합니다.' }],
      pages,
    ).accepted,
    [],
  );
});
