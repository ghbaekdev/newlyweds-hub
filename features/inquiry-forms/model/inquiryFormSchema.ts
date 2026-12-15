import { z } from 'zod';

import { inquirySchema } from '../../../entities/inquiries/model/inquirySchema.ts';

/** 저장하는 문의에 폼에서만 쓰는 값을 더한 것. 브라우저 폼과 서버 액션이 같이 쓴다. */
export const inquiryFormSchema = inquirySchema.extend({
  consent: z
    .boolean()
    .refine((agreed) => agreed, { error: '개인정보 수집·이용에 동의해야 보낼 수 있어요.' }),
  /** 사람에게 보이지 않는 입력란. 채워져 있으면 자동 입력 프로그램으로 본다. */
  website: z.string(),
});

export type InquiryFormInput = z.input<typeof inquiryFormSchema>;
export type InquiryFormValues = z.output<typeof inquiryFormSchema>;
