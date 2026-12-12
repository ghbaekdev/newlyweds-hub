import { io } from 'next/cache';
import 'server-only';

import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import { missingTable } from '../lib/missingTable';
import type { HousingFacts } from '../model/housingDetail';

export type HousingDetailRow = {
  notice_slug: string;
  document_version: string;
  facts: HousingFacts;
  organized_at: string;
};

/** 목록에 쓰는 검색용 값. 최근에 정리한 1,000건이면 접수 중·예정 공고를 모두 덮는다. */
export async function getHousingDetails(): Promise<HousingDetailRow[]> {
  await io();
  const { data, error } = await createServerSupabase()
    .from('housing_notice_details')
    .select('notice_slug, document_version, organized_at, facts:result->facts')
    .order('organized_at', { ascending: false })
    .limit(1000)
    .overrideTypes<HousingDetailRow[], { merge: false }>();
  if (missingTable(error)) return [];
  if (error) throw new Error(`공고 상세 목록 조회 실패: ${error.message}`);
  return data;
}
