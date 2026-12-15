import { z } from 'zod';

import { InquiryCategory } from './inquiryCategory.ts';

export const INQUIRY_EMAIL_MAX = 254;
export const INQUIRY_MESSAGE_MIN = 10;
export const INQUIRY_MESSAGE_MAX = 2000;

/** Postgres char_length처럼 코드 포인트로 센다. 이모지 하나가 JS length로는 2다. */
export function inquiryMessageLength(message: string) {
  return [...message.trim()].length;
}

/** 저장하는 문의 한 건. 브라우저와 서버가 함께 쓰고, 같은 한도를 inquiries 테이블의 check에도 둔다. */
export const inquirySchema = z.object({
  category: z.enum(InquiryCategory, { error: '문의 유형을 골라 주세요.' }),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, { error: '답변받을 이메일을 적어 주세요.', abort: true })
    .max(INQUIRY_EMAIL_MAX, { error: '이메일이 너무 길어요.', abort: true })
    .pipe(z.email({ error: '이메일 주소를 확인해 주세요. 예: name@example.com' })),
  message: z
    .string()
    .trim()
    .refine((message) => inquiryMessageLength(message) >= INQUIRY_MESSAGE_MIN, {
      error: `문의 내용을 ${INQUIRY_MESSAGE_MIN}자 이상 적어 주세요.`,
    })
    .refine((message) => inquiryMessageLength(message) <= INQUIRY_MESSAGE_MAX, {
      error: `문의 내용은 ${INQUIRY_MESSAGE_MAX.toLocaleString('ko-KR')}자까지 적을 수 있어요.`,
    }),
});

export type Inquiry = z.output<typeof inquirySchema>;
