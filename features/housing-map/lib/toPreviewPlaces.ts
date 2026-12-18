import type { GeocodedAddress } from '@/entities/geocoded-addresses/model/types';

import { normalizeAddress } from '../../../entities/geocoded-addresses/lib/normalizeAddress.ts';
import type { MapPlace } from '../model/types';
import { toMapPlace } from './toMapPlace.ts';

/** 공고 상세의 위치 미리보기에 쓸 주소. 좌표가 있는 주소가 하나도 없으면 null */
export function toPreviewPlaces(
  places: { name: string; address: string }[],
  geocoded: GeocodedAddress[],
): MapPlace[] | null {
  const dictionary = new Map(geocoded.map((entry) => [normalizeAddress(entry.address), entry]));
  const result = places.map(({ name, address }) =>
    // 미리보기는 핀만 그린다. 주택형은 지도 화면에서 본다.
    toMapPlace(
      { name, address, units: [], sourcePage: null },
      dictionary.get(normalizeAddress(address)),
    ),
  );
  return result.some(({ position }) => position !== null) ? result : null;
}
