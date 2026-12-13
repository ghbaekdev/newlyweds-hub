import { cacheLife, cacheTag, io } from 'next/cache';
import 'server-only';

import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import { missingTable } from '../lib/missingTable';
import { HousingCacheTag } from '../model/cacheTags';
import type { HousingFacts } from '../model/housingDetail';

const UNDEFINED_COLUMN = '42703';

export type HousingDetailRow = {
  notice_slug: string;
  document_version: string;
  schema_version?: number;
  facts: HousingFacts;
  organized_at: string;
};

/**
 * 목록에 쓰는 검색용 값. 최근에 정리한 1,000건이면 접수 중·예정 공고를 모두 덮는다.
 * 화면에는 캐시한 값을 쓰고, 게시 여부를 판단하는 Muse 경로만 fresh로 새로 읽는다.
 */
export async function getHousingDetails(fresh = false): Promise<HousingDetailRow[]> {
  return fresh ? readDetails() : readCachedDetails();
}

async function readCachedDetails() {
  'use cache';
  cacheLife('hours');
  cacheTag(HousingCacheTag.DETAILS);
  return readDetails();
}

async function readDetails() {
  await io();
  const client = createServerSupabase();
  const read = (columns: string) =>
    client
      .from('housing_notice_details')
      .select(columns)
      .order('organized_at', { ascending: false })
      .limit(1000)
      .overrideTypes<HousingDetailRow[], { merge: false }>();
  const columns = 'notice_slug, document_version, organized_at, facts:result->facts';
  let { data, error } = await read(`${columns}, schema_version`);
  // schema_version 열을 만들기 전의 DB에서는 열 없이 읽는다.
  if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await read(columns));
  if (missingTable(error)) return [];
  if (error) throw new Error(`공고 상세 목록 조회 실패: ${error.message}`);
  return data ?? [];
}
