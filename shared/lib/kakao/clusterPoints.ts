import type { Bounds } from '@/shared/lib/geo/bounds';

type LatLng = { lat: number; lng: number };

export type ClusterItem<T extends { id: string; position: LatLng }> =
  | { kind: 'point'; point: T }
  | {
      kind: 'cluster';
      /** 같은 칸이면 지도를 옮겨도 그대로인 key */
      key: string;
      ids: string[];
      count: number;
      /** 묶인 점들의 가운데 */
      position: LatLng;
      /** 묶인 점들을 모두 담는 범위. 누르면 이 범위로 확대한다. */
      bounds: Bounds;
    };

/** 한 칸의 화면 크기(px). 말풍선 핀 하나쯤의 너비다. */
const CELL_PX = 80;
/** 칸을 나누는 기준 위도. 한국 가운데쯤으로 고정해야 지도를 옮겨도 칸이 흔들리지 않는다. */
const REFERENCE_LAT = 36;
const METERS_PER_DEGREE_LAT = 110_574;
const METERS_PER_DEGREE_LNG = 111_320 * Math.cos((REFERENCE_LAT * Math.PI) / 180);

/**
 * 지금 확대 수준에서 화면상 가까운 점끼리 묶는다.
 * 세계에 고정된 격자(한 칸 CELL_PX)를 깔고, 한 칸에 둘 이상 있으면 숫자 원 하나로 합친다.
 * 결과는 각 칸에서 처음 나온 점의 순서를 따른다.
 */
export function clusterPoints<T extends { id: string; position: LatLng }>(
  points: T[],
  metersPerPixel: number,
): ClusterItem<T>[] {
  const cellMeters = CELL_PX * metersPerPixel;
  const cells = new Map<string, T[]>();

  for (const point of points) {
    const column = Math.floor((point.position.lng * METERS_PER_DEGREE_LNG) / cellMeters);
    const row = Math.floor((point.position.lat * METERS_PER_DEGREE_LAT) / cellMeters);
    const key = `${column}:${row}`;
    const members = cells.get(key);
    if (members) members.push(point);
    else cells.set(key, [point]);
  }

  return [...cells].map(([key, members]): ClusterItem<T> => {
    if (members.length === 1) return { kind: 'point', point: members[0] };

    const lats = members.map((member) => member.position.lat);
    const lngs = members.map((member) => member.position.lng);
    return {
      kind: 'cluster',
      key: `cluster:${key}`,
      ids: members.map((member) => member.id),
      count: members.length,
      position: {
        lat: lats.reduce((sum, lat) => sum + lat, 0) / members.length,
        lng: lngs.reduce((sum, lng) => sum + lng, 0) / members.length,
      },
      bounds: {
        south: Math.min(...lats),
        west: Math.min(...lngs),
        north: Math.max(...lats),
        east: Math.max(...lngs),
      },
    };
  });
}
