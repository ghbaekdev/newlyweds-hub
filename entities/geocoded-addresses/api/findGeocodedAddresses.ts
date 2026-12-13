import 'server-only';

import { missingTable } from '@/entities/housing-notices/lib/missingTable';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { GeocodedAddress } from '../model/types';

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

/** 주소가 URL 쿼리에 들어가므로 나눠 읽는다. */
const CHUNK = 50;

/** 주어진 주소의 사전 행(못 찾은 주소 포함). 조회 전에 다시 볼 주소를 고를 때 쓴다. 캐시하지 않는다. */
export async function findGeocodedAddresses(addresses: string[]): Promise<GeocodedAddress[]> {
  const client = createAdminClient();
  const rows: GeocodedAddressRow[] = [];
  for (let i = 0; i < addresses.length; i += CHUNK) {
    const { data, error } = await client
      .from('geocoded_addresses')
      .select(
        'address, status, precision, lat, lng, station_name, station_distance_m, attempts, updated_at',
      )
      .in('address', addresses.slice(i, i + CHUNK))
      .overrideTypes<GeocodedAddressRow[], { merge: false }>();
    if (missingTable(error)) return [];
    if (error) throw new Error(`주소 사전 조회 실패: ${error.message}`);
    rows.push(...(data ?? []));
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
