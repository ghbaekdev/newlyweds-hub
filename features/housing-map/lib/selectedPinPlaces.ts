import type { MapNotice } from '../model/types.ts';

/**
 * 고른 공고에서 지도에 핀으로 그릴 주소 순번. 필터(면적·보증금·월세 등)에 맞는 주소만 그린다.
 * 고른 공고가 필터에 하나도 맞지 않으면(주소로 바로 열었을 때 등) 핀이 사라지지 않게 위치 있는 주소를 모두 그린다.
 */
export function selectedPinPlaces(
  notice: MapNotice,
  matching: { notice: MapNotice; places: number[] }[],
): number[] {
  const entry = matching.find((item) => item.notice.key === notice.key);
  if (entry) return entry.places;
  return notice.places.flatMap(({ position }, index) => (position ? [index] : []));
}
