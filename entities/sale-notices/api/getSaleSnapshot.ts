import { cacheLife, cacheTag, io } from 'next/cache';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import 'server-only';

import { missingTable } from '@/shared/lib/supabase/missingTable';
import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import { SALE_NOTICES_CACHE_TAG } from '../model/cacheTags';
import type { SaleSnapshot } from '../model/types';

/**
 * 하루 한 번 수집한 청약홈 분양 공고. 아직 게시한 적이 없으면 로컬 수집 결과를, 그것도 없으면 null을 돌려준다.
 * 화면에는 캐시한 값을 쓰고, 알림 발송만 fresh로 새로 읽는다.
 */
export async function getSaleSnapshot(fresh = false): Promise<SaleSnapshot | null> {
  return fresh ? readSnapshot() : readCachedSnapshot();
}

async function readCachedSnapshot() {
  'use cache';
  cacheLife('days');
  cacheTag(SALE_NOTICES_CACHE_TAG);
  return readSharedSnapshot();
}

async function readSharedSnapshot() {
  'use cache: remote';
  cacheLife('days');
  cacheTag(SALE_NOTICES_CACHE_TAG);
  return readSnapshot();
}

async function readSnapshot(): Promise<SaleSnapshot | null> {
  await io();
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    const { data, error } = await createServerSupabase()
      .from('applyhome_sales')
      .select('snapshot')
      .eq('id', 1)
      .maybeSingle<{ snapshot: SaleSnapshot }>();
    if (error && !missingTable(error)) {
      throw new Error(`청약홈 분양 조회 실패: ${error.message}`);
    }
    if (data) return data.snapshot;
  }
  try {
    const file = path.resolve(process.env.MYHOME_DATA_DIR || '.cache/myhome', 'applyhome.json');
    return JSON.parse(await readFile(file, 'utf8')) as SaleSnapshot;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return null;
  }
}
