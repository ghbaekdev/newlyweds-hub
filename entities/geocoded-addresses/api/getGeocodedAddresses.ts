import { cacheLife, cacheTag, io } from 'next/cache';
import 'server-only';

import { missingTable } from '@/shared/lib/supabase/missingTable';
import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import {
  geocodedAddressFields,
  type GeocodedAddressRow,
  toGeocodedAddress,
} from '../lib/geocodedAddressRow';
import { GEOCODED_ADDRESSES_CACHE_TAG } from '../model/cacheTags';
import { type GeocodedAddress, GeocodeStatus } from '../model/types';

const PAGE_SIZE = 1000;

/** 지도에 찍을 수 있는 주소 전부. 못 찾은 주소는 읽지 않는다. */
export async function getGeocodedAddresses(): Promise<GeocodedAddress[]> {
  'use cache';
  cacheLife('days');
  cacheTag(GEOCODED_ADDRESSES_CACHE_TAG);
  return readSharedAddresses();
}

async function readSharedAddresses(): Promise<GeocodedAddress[]> {
  'use cache: remote';
  cacheLife('days');
  cacheTag(GEOCODED_ADDRESSES_CACHE_TAG);
  await io();
  const client = createServerSupabase();
  const rows: GeocodedAddressRow[] = [];
  // 사전은 지우지 않고 쌓이므로 PostgREST 기본 상한(1,000행)을 넘으면 끝까지 나눠 읽는다.
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from('geocoded_addresses')
      .select(geocodedAddressFields)
      .eq('status', GeocodeStatus.FOUND)
      .order('address')
      .range(from, from + PAGE_SIZE - 1)
      .overrideTypes<GeocodedAddressRow[], { merge: false }>();
    if (missingTable(error)) return [];
    if (error) throw new Error(`주소 좌표 조회 실패: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows.map(toGeocodedAddress);
}
