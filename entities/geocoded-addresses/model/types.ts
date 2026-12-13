export const GeocodeStatus = {
  FOUND: 'found',
  NOT_FOUND: 'not_found',
} as const;
export type GeocodeStatus = (typeof GeocodeStatus)[keyof typeof GeocodeStatus];

export const GeocodePrecision = {
  /** 지번·도로명까지 일치 */
  EXACT: 'exact',
  /** 지구·블록·단지 이름으로 찾음 */
  APPROXIMATE: 'approximate',
} as const;
export type GeocodePrecision = (typeof GeocodePrecision)[keyof typeof GeocodePrecision];

/** `not_found` 주소를 다시 조회하는 최대 횟수 */
export const GEOCODE_MAX_ATTEMPTS = 5;
/** 가장 가까운 지하철역을 찾는 반경(m) */
export const STATION_RADIUS_M = 2000;

export type GeocodeResult = {
  status: GeocodeStatus;
  precision: GeocodePrecision | null;
  lat: number | null;
  lng: number | null;
  stationName: string | null;
  stationDistanceM: number | null;
};

export type GeocodedAddress = GeocodeResult & {
  address: string;
  attempts: number;
  updatedAt: string;
};
