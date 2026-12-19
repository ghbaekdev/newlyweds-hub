import { cacheLife, cacheTag, io } from 'next/cache';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import 'server-only';

import { missingTable } from '@/shared/lib/supabase/missingTable';
import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import { HousingCacheTag } from '../model/cacheTags';
import type { MyhomeCatalog } from '../model/myhomeCatalog';

/** 화면에는 캐시한 카탈로그를 쓴다. 게시 여부를 판단하는 Muse 경로만 fresh로 새로 읽는다. */
export async function getMyhomeCatalog(fresh = false): Promise<MyhomeCatalog | null> {
  return fresh ? readCatalog() : readCachedCatalog();
}

async function readCachedCatalog() {
  'use cache';
  cacheTag(HousingCacheTag.CATALOG);
  const catalog = await readSharedCatalog();
  // 게시본 대신 로컬 사본을 읽었으면 Supabase가 돌아오는 대로 바꾸도록 짧게 둔다.
  if (catalog?.verificationUnavailable) cacheLife('minutes');
  else cacheLife('days');
  return catalog;
}

async function readSharedCatalog() {
  'use cache: remote';
  cacheTag(HousingCacheTag.CATALOG);
  const catalog = await readCatalog();
  if (catalog?.verificationUnavailable) cacheLife('minutes');
  else cacheLife('days');
  return catalog;
}

async function readCatalog(): Promise<MyhomeCatalog | null> {
  await io();
  let local: MyhomeCatalog | null = null;
  const dir = process.env.MYHOME_DATA_DIR || '.cache/myhome';
  try {
    local = JSON.parse(await readFile(path.resolve(dir, 'catalog.json'), 'utf8')) as MyhomeCatalog;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return local;
  }

  const { data, error } = await createServerSupabase()
    .from('myhome_catalog')
    .select('snapshot')
    .eq('id', 1)
    .maybeSingle<{ snapshot: MyhomeCatalog }>();

  if (error && local) return { ...local, verificationUnavailable: true };

  if (error && !missingTable(error)) {
    throw new Error(`마이홈 목록 조회 실패: ${error.message}`);
  }

  const published = data?.snapshot;
  return published ?? (local && { ...local, verificationUnavailable: true });
}
