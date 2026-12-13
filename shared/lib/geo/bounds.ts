/** 지도에 보이는 직사각형 범위 */
export type Bounds = { south: number; west: number; north: number; east: number };

export function inBounds(position: { lat: number; lng: number }, bounds: Bounds): boolean {
  return (
    position.lat >= bounds.south &&
    position.lat <= bounds.north &&
    position.lng >= bounds.west &&
    position.lng <= bounds.east
  );
}
