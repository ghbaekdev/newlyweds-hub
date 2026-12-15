import assert from 'node:assert/strict';
import test from 'node:test';

import { inquiryFormSchema } from './inquiryFormSchema.ts';

const values = {
  category: 'suggestion',
  email: 'name@example.com',
  message: '관심 공고 알림이 있으면 좋겠어요.',
  consent: true,
  website: '',
};

test('개인정보 수집·이용에 동의해야 통과한다', () => {
  assert.equal(inquiryFormSchema.safeParse(values).success, true);
  const result = inquiryFormSchema.safeParse({ ...values, consent: false });
  assert.deepEqual(
    result.error?.issues.map(({ path }) => path[0]),
    ['consent'],
  );
});

test('문의에 저장하는 값도 함께 검증한다', () => {
  assert.equal(inquiryFormSchema.safeParse({ ...values, email: 'name@' }).success, false);
  assert.equal(inquiryFormSchema.safeParse(null).success, false);
});
