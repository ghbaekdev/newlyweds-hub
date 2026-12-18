import type { GeocodedAddress } from '../model/types';

export type GeocodedAddressRow = {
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

export const geocodedAddressFields =
  'address, status, precision, lat, lng, station_name, station_distance_m, attempts, updated_at';

export function toGeocodedAddress(row: GeocodedAddressRow): GeocodedAddress {
  return {
    address: row.address,
    status: row.status,
    precision: row.precision,
    lat: row.lat,
    lng: row.lng,
    stationName: row.station_name,
    stationDistanceM: row.station_distance_m,
    attempts: row.attempts,
    updatedAt: row.updated_at,
  };
}
