import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { GeocodedAddress } from '../model/types';

/** 조회한 주소를 사전에 넣거나 덮어쓴다. */
export async function saveGeocodedAddresses(rows: GeocodedAddress[]): Promise<void> {
  if (rows.length === 0) return;
  const { error } = await createAdminClient()
    .from('geocoded_addresses')
    .upsert(
      rows.map((row) => ({
        address: row.address,
        status: row.status,
        precision: row.precision,
        lat: row.lat,
        lng: row.lng,
        station_name: row.stationName,
        station_distance_m: row.stationDistanceM,
        attempts: row.attempts,
        updated_at: row.updatedAt,
      })),
    );
  if (error) throw new Error(`주소 사전 저장 실패: ${error.message}`);
}
