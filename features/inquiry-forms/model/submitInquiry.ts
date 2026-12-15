'use server';

import { countRecentInquiries } from '@/entities/inquiries/api/countRecentInquiries';
import { createInquiry } from '@/entities/inquiries/api/createInquiry';

import { inquiryFormSchema } from './inquiryFormSchema';

const HOURLY_LIMIT = 60;
const HOURLY_LIMIT_PER_EMAIL = 5;

export type InquiryResult = { ok: true } | { ok: false; message: string };

/** 로그인 없이 부를 수 있다. 브라우저 검증을 믿지 않고 같은 스키마로 다시 확인한다. */
export async function submitInquiry(input: unknown): Promise<InquiryResult> {
  const parsed = inquiryFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: '입력한 내용을 다시 확인해 주세요.' };

  const { category, email, message, website } = parsed.data;
  // 걸러졌다는 것을 알리지 않으려고 성공으로 답한다.
  if (website) return { ok: true };

  try {
    const [total, fromEmail] = await Promise.all([
      countRecentInquiries(),
      countRecentInquiries(email),
    ]);
    if (total >= HOURLY_LIMIT || fromEmail >= HOURLY_LIMIT_PER_EMAIL)
      return { ok: false, message: '짧은 시간에 문의가 많이 들어왔어요. 1시간 뒤에 보내 주세요.' };
    await createInquiry({ category, email, message });
  } catch (error) {
    console.error('문의 저장 실패:', error instanceof Error ? error.message : '알 수 없는 오류');
    return { ok: false, message: '문의를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.' };
  }
  return { ok: true };
}
