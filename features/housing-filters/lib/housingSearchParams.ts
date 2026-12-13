import { ApplicationStatus } from '../../../entities/housing-notices/model/applicationStatus.ts';
import {
  HousingTarget,
  HousingTenure,
} from '../../../entities/housing-notices/model/housingDetail.ts';
import { parseSearchQuery } from '../../../shared/lib/parseSearchQuery.ts';

export const HousingSort = { LATEST: 'latest', DEADLINE: 'deadline' } as const;
export const CONDITIONS_ON = 'on';

/** 목록에는 접수 중·예정 공고만 나온다. */
export const housingStatuses: string[] = [
  ApplicationStatus.OPEN,
  ApplicationStatus.UPCOMING,
  ApplicationStatus.UNKNOWN,
];

/** 분양은 분양 목록에 따로 있다. */
export const rentalTenures: string[] = [HousingTenure.MONTHLY, HousingTenure.JEONSE];

const allowed = {
  region: (value: string) => /^[가-힣]{2,30}(?:[|][가-힣]{1,30})?$/.test(value),
  tenure: (value: string) => rentalTenures.includes(value),
  target: (value: string) => (Object.values(HousingTarget) as string[]).includes(value),
  status: (value: string) => housingStatuses.includes(value),
  sort: (value: string) => value === HousingSort.DEADLINE,
  conditions: (value: string) => value === CONDITIONS_ON,
};
export type HousingViewKey = keyof typeof allowed;

/** 목록 화면의 상태로 쓰는 값만 남긴다. 모르는 키와 값은 버린다. */
export function housingSearchParams(source: { get: (key: string) => string | null }) {
  const result = new URLSearchParams();
  const q = parseSearchQuery(source.get('q') ?? undefined);
  if (q) result.set('q', q);
  for (const key of Object.keys(allowed) as HousingViewKey[]) {
    const value = source.get(key);
    if (value && allowed[key](value)) result.set(key, value);
  }
  return result;
}

export function housingConditionPath(params: URLSearchParams) {
  const filters = housingSearchParams(params);
  filters.set('from', 'housing');
  return `/my-page/conditions?${filters}`;
}
