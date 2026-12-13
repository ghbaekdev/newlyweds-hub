import { MyhomeKind } from '../../../entities/housing-notices/model/types.ts';
import { MapNoticeStatus } from '../model/types.ts';
import type { MapNotice } from '../model/types.ts';

export type MapFilters = {
  /** '시도' 또는 '시도|시군구' */
  regions: string[];
  kinds: MyhomeKind[];
  statuses: MapNoticeStatus[];
  /** 전용면적(㎡) */
  areaMin: number | null;
  areaMax: number | null;
  /** 원 단위 */
  depositMax: number | null;
  rentMax: number | null;
  conditions: boolean;
};

export type MapSelection = { notice: string | null; place: number };

export const emptyMapFilters: MapFilters = {
  regions: [],
  kinds: [],
  statuses: [],
  areaMin: null,
  areaMax: null,
  depositMax: null,
  rentMax: null,
  conditions: false,
};

/** `conditions` 쿼리에서 '내 조건으로 보기'가 켜진 값 */
export const MAP_CONDITIONS_ON = 'on';

const REGION = /^[가-힣]{2,30}(?:[|][가-힣]{1,30})?$/;
const kinds: string[] = Object.values(MyhomeKind);
const statuses: string[] = Object.values(MapNoticeStatus);

function list<T extends string>(raw: string | null, valid: (value: string) => boolean): T[] {
  if (!raw) return [];
  return [...new Set(raw.split(',').filter(valid))] as T[];
}

function number(raw: string | undefined): number | null {
  if (!raw || !/^\d+(?:\.\d+)?$/.test(raw)) return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function integer(raw: string | null): number | null {
  if (!raw || !/^\d{1,15}$/.test(raw)) return null;
  return Number(raw);
}

/** 주소의 검색 파라미터에서 필터와 선택을 읽는다. 모르는 값은 버린다. */
export function mapSearchParams(source: { get(key: string): string | null }): {
  filters: MapFilters;
  selection: MapSelection;
} {
  const [min, max] = (source.get('area') ?? '').split('-');
  let areaMin = number(min);
  let areaMax = number(max);
  if (areaMin !== null && areaMax !== null && areaMin > areaMax) {
    areaMin = null;
    areaMax = null;
  }
  const notice = source.get('notice');
  const place = Number(source.get('place'));
  return {
    filters: {
      regions: list(source.get('region'), (value) => REGION.test(value)),
      kinds: list<MyhomeKind>(source.get('kind'), (value) => kinds.includes(value)),
      statuses: list<MapNoticeStatus>(source.get('status'), (value) => statuses.includes(value)),
      areaMin,
      areaMax,
      depositMax: integer(source.get('deposit')),
      rentMax: integer(source.get('rent')),
      conditions: source.get('conditions') === MAP_CONDITIONS_ON,
    },
    selection: {
      notice: notice ? notice : null,
      place: Number.isInteger(place) && place > 0 ? place : 0,
    },
  };
}

/** 기본값은 쓰지 않는다. */
export function toMapSearch(filters: MapFilters, selection: MapSelection): URLSearchParams {
  const result = new URLSearchParams();
  if (filters.regions.length) result.set('region', filters.regions.join(','));
  if (filters.kinds.length) result.set('kind', filters.kinds.join(','));
  if (filters.statuses.length) result.set('status', filters.statuses.join(','));
  if (filters.areaMin !== null || filters.areaMax !== null) {
    result.set('area', `${filters.areaMin ?? ''}-${filters.areaMax ?? ''}`);
  }
  if (filters.depositMax !== null) result.set('deposit', String(filters.depositMax));
  if (filters.rentMax !== null) result.set('rent', String(filters.rentMax));
  if (filters.conditions) result.set('conditions', MAP_CONDITIONS_ON);
  if (selection.notice) {
    result.set('notice', selection.notice);
    if (selection.place > 0) result.set('place', String(selection.place));
  }
  return result;
}

/** 없는 공고면 null, 없는 주소 순번이면 첫 주소로 돌린다. */
export function resolveSelection(
  notices: MapNotice[],
  selection: MapSelection,
): { notice: MapNotice; place: number } | null {
  const notice = notices.find(({ key }) => key === selection.notice);
  if (!notice) return null;
  return { notice, place: notice.places[selection.place] ? selection.place : 0 };
}
