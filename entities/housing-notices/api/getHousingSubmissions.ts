import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { DocumentRow } from '../lib/selectHousingQueue';

const REJECTION_DAYS = 90;

/** 재시도 제한에 쓰는 거절 기록과 오늘(한국 날짜) 게시한 건수 */
export async function getHousingSubmissions(now: number) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now);
  const client = createAdminClient();
  const [rejections, published] = await Promise.all([
    client
      .from('housing_detail_submissions')
      .select('notice_slug, document_version')
      .eq('accepted', false)
      .gte('submitted_at', new Date(now - REJECTION_DAYS * 86_400_000).toISOString())
      .order('submitted_at', { ascending: false })
      .limit(1000)
      .overrideTypes<DocumentRow[], { merge: false }>(),
    client
      .from('housing_detail_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('accepted', true)
      .gte('submitted_at', `${today}T00:00:00+09:00`),
  ]);
  const error = rejections.error ?? published.error;
  if (error) throw new Error(`상세 제출 기록 조회 실패: ${error.message}`);
  return { rejections: rejections.data ?? [], publishedToday: published.count ?? 0 };
}
