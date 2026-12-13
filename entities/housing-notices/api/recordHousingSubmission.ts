import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import { HOUSING_DETAIL_SCHEMA } from '../model/housingDetail';

type Submission = {
  notice_slug: string;
  document_version: string;
  accepted: boolean;
  errors: string[];
  warnings: string[];
};

export async function recordHousingSubmission(submission: Submission) {
  const { error } = await createAdminClient()
    .from('housing_detail_submissions')
    .insert({ ...submission, schema_version: HOUSING_DETAIL_SCHEMA });
  if (error) throw new Error(`상세 제출 기록 실패: ${error.message}`);
}
