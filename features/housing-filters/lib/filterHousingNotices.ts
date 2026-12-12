import type { HousingNoticeSummary } from '@/entities/housing-notices/model/housingNotice';

import { AssessmentStatus } from '../../../entities/housing-notices/model/housingNotice.ts';
import { HousingSort } from './housingSearchParams.ts';

/** 빈 문자열은 거르지 않는다는 뜻이다. */
type Filters = {
  query: string;
  region: string;
  tenure: string;
  target: string;
  status: string;
  sort: string;
  hideIneligible: boolean;
};

function inRegion(regions: string[], selected: string) {
  // 시·군·구를 모르는 공고는 그 시·도의 어느 시·군·구를 골라도 남긴다.
  const [province] = selected.split('|');
  return regions.some(
    (region) =>
      region === selected ||
      region === province ||
      (selected === province && region.startsWith(`${province}|`)),
  );
}

/** 조건에 맞는 공고와, 다른 조건은 맞지만 부적합이라 숨긴 건수 */
export function filterHousingNotices(notices: HousingNoticeSummary[], filters: Filters) {
  const term = filters.query.trim().toLocaleLowerCase('ko');
  const matched = notices.filter(
    (notice) =>
      (!filters.region || inRegion(notice.regions, filters.region)) &&
      (!filters.tenure || notice.tenure === filters.tenure) &&
      (!filters.target || notice.targetGroups.some((target) => target === filters.target)) &&
      (!filters.status || notice.applicationStatus === filters.status) &&
      (!term ||
        [notice.title, notice.supplier, notice.supplyType, ...notice.regions]
          .join(' ')
          .replaceAll('|', ' ')
          .toLocaleLowerCase('ko')
          .includes(term)),
  );
  const visible = filters.hideIneligible
    ? matched.filter(({ assessment }) => assessment?.status !== AssessmentStatus.INELIGIBLE)
    : matched;
  return {
    visible: visible.toSorted((a, b) =>
      filters.sort === HousingSort.DEADLINE
        ? (a.closesAt ?? Infinity) - (b.closesAt ?? Infinity) || 0
        : (b.announceDate ?? '').localeCompare(a.announceDate ?? ''),
    ),
    hidden: matched.length - visible.length,
  };
}
