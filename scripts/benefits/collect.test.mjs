import assert from 'node:assert/strict';
import test from 'node:test';

import { isYouthCandidate, sourceHash, toSource } from './collect.mjs';

const base = {
  서비스ID: '1',
  서비스명: '청년 월세 지원',
  서비스분야: '주거·자립',
  지원유형: '현금',
};

test('picks youth cash and voucher services in housing, living and jobs fields', () => {
  assert.equal(isYouthCandidate(base), true);
  assert.equal(isYouthCandidate({ ...base, 지원유형: '기타(교육)' }), false);
  assert.equal(isYouthCandidate({ ...base, 서비스분야: '농림축산어업' }), false);
  assert.equal(
    isYouthCandidate({ ...base, 서비스명: '주거비 지원', 지원대상: '만 19세~34세 무주택자' }),
    true,
  );
  assert.equal(isYouthCandidate({ ...base, 서비스명: '주거비 지원' }), false);
  assert.equal(isYouthCandidate({ ...base, 지원유형: '현물, 이용권' }), true);
});

test('builds a source with the existing keys, detail winning over the list row', () => {
  const list = { ...base, 소관기관유형: '지방자치단체', 서비스분야: '주거·자립', 지원내용: '목록' };
  const source = toSource(
    list,
    { 서비스명: '청년 월세 한시 특별지원', 지원내용: '상세' },
    { JA0110: 19, JA0111: '34' },
  );
  assert.equal(source.service_id, '1');
  assert.equal(source.서비스명, '청년 월세 한시 특별지원');
  assert.equal(source.지원내용, '상세');
  assert.equal(source.소관기관유형, '지방자치단체');
  assert.deepEqual(source.조건_연령, [19, 34]);
  assert.equal(source.source_hash, sourceHash(source));
  assert.match(source.source_hash, /^[0-9a-f]{16}$/);
});

test('uses null ages when conditions are missing', () => {
  assert.deepEqual(toSource(base, null, {}).조건_연령, [null, null]);
});
