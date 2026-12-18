import type { GeocodedAddress } from '@/entities/geocoded-addresses/model/types';

import {
  GeocodePrecision,
  GeocodeStatus,
} from '../../../entities/geocoded-addresses/model/types.ts';
import type { MapPlace } from '../model/types';

type Place = Pick<MapPlace, 'name' | 'address' | 'units' | 'sourcePage'>;

/** 공고의 주소에 주소 사전의 좌표와 가까운 역을 붙인다. 역은 정확한 좌표일 때만 붙인다. */
export function toMapPlace(place: Place, entry: GeocodedAddress | undefined): MapPlace {
  const position =
    entry?.status === GeocodeStatus.FOUND && entry.lat !== null && entry.lng !== null
      ? { lat: entry.lat, lng: entry.lng }
      : null;
  const approximate = position !== null && entry?.precision === GeocodePrecision.APPROXIMATE;
  return {
    ...place,
    position,
    approximate,
    station:
      position && !approximate && entry?.stationName && entry.stationDistanceM !== null
        ? { name: entry.stationName, distanceM: entry.stationDistanceM }
        : null,
  };
}
