import { io } from 'next/cache';
import 'server-only';

import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import { currentHousingDetail } from '../lib/currentHousingDetail';
import { missingTable } from '../lib/missingTable';
import type { HousingDetail } from '../model/housingDetail';
import type { MyhomeCatalogItem } from '../model/myhomeCatalog';

type Row = { document_version: string; result: HousingDetail; organized_at: string };

/** 공고의 현재 원문으로 정리한 상세. 없거나 원문이 바뀌었으면 undefined */
export async function getHousingDetail(notice: MyhomeCatalogItem) {
  await io();
  const { data, error } = await createServerSupabase()
    .from('housing_notice_details')
    .select('document_version, result, organized_at')
    .eq('notice_slug', notice.slug)
    .maybeSingle<Row>();
  if (missingTable(error)) return undefined;
  if (error) throw new Error(`공고 상세 조회 실패: ${error.message}`);
  return currentHousingDetail(notice, data ?? undefined);
}
