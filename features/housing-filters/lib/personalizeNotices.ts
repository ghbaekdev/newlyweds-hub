import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';

import {
  ApplicationStatus,
  getApplicationStatus,
  getRouteApplicationStatus,
} from '../../../entities/housing-notices/lib/getApplicationStatus.ts';
import { matchNoticeRegions } from '../../../entities/housing-notices/lib/matchNoticeRegions.ts';

export const HousingFilter = { ALL: '', ANY: 'all', ACTIVE: 'active' } as const;

type Filters = {
  query: string;
  kind: string;
  supplier: string;
  supplyType: string;
  applicationStatus: string;
  region?: string;
};

const statusOrder = [
  ApplicationStatus.OPEN,
  ApplicationStatus.UPCOMING,
  ApplicationStatus.UNKNOWN,
  ApplicationStatus.CLOSED,
];

export function withApplicationStatus(notice: MyhomeNoticeSummary, now: number) {
  const statuses = notice.applicationPeriods?.length
    ? notice.applicationPeriods.map((period) => getRouteApplicationStatus(period, now))
    : [getApplicationStatus(notice.catalogPeriod, now)];

  return {
    ...notice,
    applicationStatus:
      statusOrder.find((status) => statuses.includes(status)) ?? ApplicationStatus.UNKNOWN,
  };
}

export function filterHousingNotices(notices: MyhomeNoticeSummary[], filters: Filters) {
  const term = filters.query.trim().toLocaleLowerCase('ko');
  const region = filters.region?.trim().replace(/[\s|]+/g, '|');

  return notices.filter((notice) => {
    const status = notice.applicationStatus ?? ApplicationStatus.UNKNOWN;
    const locations = notice.regions?.length ? notice.regions : [notice.location];
    const matchesRegion =
      !region ||
      locations.some((location) => location.trim().replace(/[\s|]+/g, '|') === region) ||
      matchNoticeRegions([region], locations).matched.length > 0;
    const matchesSchedule =
      !filters.applicationStatus ||
      filters.applicationStatus === HousingFilter.ANY ||
      (!notice.cancelled &&
        (filters.applicationStatus === HousingFilter.ACTIVE
          ? status !== ApplicationStatus.CLOSED
          : status === filters.applicationStatus));

    return (
      matchesSchedule &&
      matchesRegion &&
      (!filters.kind || notice.kind === filters.kind) &&
      (!filters.supplier || notice.supplier === filters.supplier) &&
      (!filters.supplyType || notice.supplyType === filters.supplyType) &&
      (!term ||
        [
          notice.title,
          notice.location,
          ...(notice.regions ?? []),
          notice.supplier,
          notice.supplyType,
        ]
          .join(' ')
          .toLocaleLowerCase('ko')
          .includes(term))
    );
  });
}

export function personalizeNotices(
  notices: MyhomeNoticeSummary[],
  desired: string[],
  now: number,
): MyhomeNoticeSummary[] {
  return notices
    .flatMap((notice) => {
      if (notice.cancelled) return [];
      const { matched, approximate } = matchNoticeRegions(
        desired,
        notice.regions?.length ? notice.regions : [notice.location],
      );
      if (desired.length && !matched.length && !approximate.length) return [];
      const scheduled = withApplicationStatus(notice, now);
      return [
        {
          notice: {
            ...scheduled,
            matchedLocation: [matched.join(', '), approximate.length ? '세부 지역 확인 필요' : '']
              .filter(Boolean)
              .join(' · '),
          },
          rank: statusOrder.indexOf(scheduled.applicationStatus),
          date: notice.catalogPeriod?.startsOn ?? notice.applicationPeriods?.[0]?.opensOn ?? '',
        },
      ];
    })
    .sort((a, b) => a.rank - b.rank || (a.date || '9999').localeCompare(b.date || '9999'))
    .map(({ notice }) => notice);
}
