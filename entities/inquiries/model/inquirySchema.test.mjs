import assert from 'node:assert/strict';
import test from 'node:test';

import { InquiryCategory } from './inquiryCategory.ts';
import { INQUIRY_MESSAGE_MAX, INQUIRY_MESSAGE_MIN, inquirySchema } from './inquirySchema.ts';

const inquiry = (over = {}) => ({
  category: InquiryCategory.NOTICE_ERROR,
  email: 'name@example.com',
  message: '접수 마감일이 원문과 달라요.',
  ...over,
});
const passes = (over) => inquirySchema.safeParse(inquiry(over)).success;

test('이메일과 내용의 앞뒤 공백을 지우고 이메일은 소문자로 바꾼다', () => {
  const result = inquirySchema.parse(
    inquiry({ email: '  Name@Example.COM ', message: '\n 접수 마감일이 달라요.  ' }),
  );
  assert.equal(result.email, 'name@example.com');
  assert.equal(result.message, '접수 마감일이 달라요.');
});

test('내용은 공백을 뺀 10자부터 2,000자까지 받는다', () => {
  assert.equal(passes({ message: '가'.repeat(INQUIRY_MESSAGE_MIN - 1) }), false);
  assert.equal(passes({ message: `${'가'.repeat(INQUIRY_MESSAGE_MIN - 1)}   ` }), false);
  assert.equal(passes({ message: '가'.repeat(INQUIRY_MESSAGE_MIN) }), true);
  assert.equal(passes({ message: '가'.repeat(INQUIRY_MESSAGE_MAX) }), true);
  assert.equal(passes({ message: '가'.repeat(INQUIRY_MESSAGE_MAX + 1) }), false);
});

test('글자 수는 DB처럼 이모지 하나를 한 글자로 센다', () => {
  assert.equal(passes({ message: '🏠'.repeat(5) }), false);
  assert.equal(passes({ message: '🏠'.repeat(INQUIRY_MESSAGE_MAX) }), true);
});

test('잘못된 이메일과 유형은 거절한다', () => {
  assert.equal(passes({ email: '' }), false);
  assert.equal(passes({ email: 'name@' }), false);
  assert.equal(passes({ email: `${'a'.repeat(250)}@example.com` }), false);
  assert.equal(passes({ category: 'refund' }), false);
  assert.equal(passes({ category: undefined }), false);
});
