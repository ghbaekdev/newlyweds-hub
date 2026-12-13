import { cacheLife, cacheTag, io } from 'next/cache';
import 'server-only';

import { missingTable } from '@/entities/housing-notices/lib/missingTable';

import { createServerSupabase } from '@/shared/lib/supabase/serverClient';

import { GEOCODED_ADDRESSES_CACHE_TAG } from '../model/cacheTags';
import { type GeocodedAddress, GeocodeStatus } from '../model/types';

type GeocodedAddressRow = {
  address: string;
  status: GeocodedAddress['status'];
  precision: GeocodedAddress['precision'];
  lat: number | null;
  lng: number | null;
  station_name: string | null;
  station_distance_m: number | null;
  attempts: number;
  updated_at: string;
};

const PAGE_SIZE = 1000;

/** 지도에 찍을 수 있는 주소 전부. 못 찾은 주소는 읽지 않는다. */
export async function getGeocodedAddresses(): Promise<GeocodedAddress[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(GEOCODED_ADDRESSES_CACHE_TAG);
  await io();
  const client = createServerSupabase();
  const rows: GeocodedAddressRow[] = [];
  // 사전은 지우지 않고 쌓이므로 PostgREST 기본 상한(1,000행)을 넘으면 끝까지 나눠 읽는다.
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from('geocoded_addresses')
      .select(
        'address, status, precision, lat, lng, station_name, station_distance_m, attempts, updated_at',
      )
      .eq('status', GeocodeStatus.FOUND)
      .order('address')
      .range(from, from + PAGE_SIZE - 1)
      .overrideTypes<GeocodedAddressRow[], { merge: false }>();
    if (missingTable(error)) return [];
    if (error) throw new Error(`주소 좌표 조회 실패: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows.map((row) => ({
    address: row.address,
    status: row.status,
    precision: row.precision,
    lat: row.lat,
    lng: row.lng,
    stationName: row.station_name,
    stationDistanceM: row.station_distance_m,
    attempts: row.attempts,
    updatedAt: row.updated_at,
  }));
}
