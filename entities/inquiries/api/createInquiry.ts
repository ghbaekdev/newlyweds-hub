import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { Inquiry } from '../model/inquirySchema';

/** 문의를 저장한다. 오류에는 코드만 싣는다(DB 메시지에 이메일·내용이 들어갈 수 있다). */
export async function createInquiry({ category, email, message }: Inquiry) {
  const { error } = await createAdminClient()
    .from('inquiries')
    .insert({ category, email, message });
  if (error) throw new Error(`Supabase inquiries insert: ${error.code}`);
}
