import type { Bounds } from '@/shared/lib/geo/bounds';

export type View = { level: number; metersPerPixel: number };

/** 이보다 가까이 보면 묶지 않는다. 같은 자리의 핀이 영영 숫자 원으로 남지 않게 한다. */
export const MAX_CLUSTER_FREE_LEVEL = 3;
const FIT_PADDING_PX = 48;

export function toBounds(bounds: kakao.maps.LatLngBounds): Bounds {
  const sw = bounds.getSouthWest();
  const ne = bounds.getNorthEast();
  return { south: sw.getLat(), west: sw.getLng(), north: ne.getLat(), east: ne.getLng() };
}

export function readView(map: kakao.maps.Map, width: number): View {
  const { south, west, north, east } = toBounds(map.getBounds());
  const lat = ((south + north) / 2) * (Math.PI / 180);
  const metersPerPixel = ((east - west) * 111_320 * Math.cos(lat)) / Math.max(width, 1);
  return { level: map.getLevel(), metersPerPixel };
}

/** 범위가 한 점이면 setBounds가 끝까지 확대하므로 그 점 둘레로만 옮긴다. */
export function moveTo(sdk: typeof kakao, map: kakao.maps.Map, bounds: Bounds, animate: boolean) {
  const sw = new sdk.maps.LatLng(bounds.south, bounds.west);
  const ne = new sdk.maps.LatLng(bounds.north, bounds.east);
  if (bounds.south === bounds.north && bounds.west === bounds.east) {
    // 확대와 이동을 함께 움직이면 서로 끌어당긴다. 확대할 일이 있으면 가운데를 먼저 옮긴다.
    if (map.getLevel() <= MAX_CLUSTER_FREE_LEVEL) {
      if (animate) map.panTo(sw);
      else map.setCenter(sw);
      return;
    }
    map.setCenter(sw);
    map.setLevel(MAX_CLUSTER_FREE_LEVEL, { animate });
    return;
  }
  const target = new sdk.maps.LatLngBounds(sw, ne);
  if (animate) map.panTo(target, FIT_PADDING_PX);
  else map.setBounds(target, FIT_PADDING_PX, FIT_PADDING_PX, FIT_PADDING_PX, FIT_PADDING_PX);
}
