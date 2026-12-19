import { cacheLife, cacheTag, io } from 'next/cache';
import 'server-only';

import { missingTable } from '@/shared/lib/supabase/missingTable';
import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import { HousingCacheTag } from '../model/cacheTags';
import type { HousingLocation } from '../model/housingDetail';

const UNDEFINED_COLUMN = '42703';

export type HousingLocationRow = {
  notice_slug: string;
  document_version: string;
  schema_version?: number;
  /** 위치를 적기 전 형식(schema 1)의 상세는 null이다. */
  locations: HousingLocation[] | null;
};

/** 지도에 쓰는 공고별 위치. 목록과 같이 최근에 정리한 1,000건을 읽는다. */
export async function getHousingLocations(): Promise<HousingLocationRow[]> {
  'use cache';
  cacheLife('days');
  cacheTag(HousingCacheTag.DETAILS);
  return readSharedLocations();
}

async function readSharedLocations(): Promise<HousingLocationRow[]> {
  'use cache: remote';
  cacheLife('days');
  cacheTag(HousingCacheTag.DETAILS);
  await io();
  const client = createServerSupabase();
  const read = (columns: string) =>
    client
      .from('housing_notice_details')
      .select(columns)
      .order('organized_at', { ascending: false })
      .limit(1000)
      .overrideTypes<HousingLocationRow[], { merge: false }>();
  const columns = 'notice_slug, document_version, locations:result->locations';
  let { data, error } = await read(`${columns}, schema_version`);
  // schema_version 열을 만들기 전의 DB에서는 열 없이 읽는다.
  if (error?.code === UNDEFINED_COLUMN) ({ data, error } = await read(columns));
  if (missingTable(error)) return [];
  if (error) throw new Error(`공고 위치 조회 실패: ${error.message}`);
  return data ?? [];
}
