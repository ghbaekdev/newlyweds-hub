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

/** 지도에 찍을 수 있는 주소 전부. 못 찾은 주소는 읽지 않는다. */
export async function getGeocodedAddresses(): Promise<GeocodedAddress[]> {
  'use cache';
  cacheLife('hours');
  cacheTag(GEOCODED_ADDRESSES_CACHE_TAG);
  await io();
  const { data, error } = await createServerSupabase()
    .from('geocoded_addresses')
    .select(
      'address, status, precision, lat, lng, station_name, station_distance_m, attempts, updated_at',
    )
    .eq('status', GeocodeStatus.FOUND)
    .overrideTypes<GeocodedAddressRow[], { merge: false }>();
  if (missingTable(error)) return [];
  if (error) throw new Error(`주소 좌표 조회 실패: ${error.message}`);
  return (data ?? []).map((row) => ({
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
