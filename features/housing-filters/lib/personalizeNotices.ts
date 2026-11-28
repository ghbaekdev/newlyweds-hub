import {
  ApplicationStatus,
  getApplicationStatus,
} from '@/entities/housing-notices/lib/getApplicationStatus';
import { matchNoticeRegions } from '@/entities/housing-notices/lib/matchNoticeRegions';
import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';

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
      if (!matched.length && !approximate.length) return [];
      const statuses = notice.applicationPeriods?.map((period) =>
        getApplicationStatus(
          {
            startsOn: period.opensOn,
            endsOn: period.closesOn,
            opensAt: period.opensAt,
            closesAt: period.closesAt,
          },
          now,
        ),
      ) ?? [getApplicationStatus(notice.catalogPeriod, now)];
      const order = [
        ApplicationStatus.OPEN,
        ApplicationStatus.UPCOMING,
        ApplicationStatus.UNKNOWN,
        ApplicationStatus.CLOSED,
      ];
      const applicationStatus =
        order.find((status) => statuses.includes(status)) ?? ApplicationStatus.UNKNOWN;
      return [
        {
          ...notice,
          applicationStatus,
          matchedLocation: [matched.join(', '), approximate.length ? '세부 지역 확인 필요' : '']
            .filter(Boolean)
            .join(' · '),
          rank: order.indexOf(applicationStatus),
          date: notice.catalogPeriod?.startsOn ?? notice.applicationPeriods?.[0]?.opensOn ?? '',
        },
      ];
    })
    .sort((a, b) => a.rank - b.rank || (a.date || '9999').localeCompare(b.date || '9999'));
}
