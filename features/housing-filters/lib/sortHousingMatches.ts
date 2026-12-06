import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';

import { ApplicationStatus } from '../../../entities/housing-notices/lib/getApplicationStatus.ts';
import { MatchStatus } from '../../../entities/housing-notices/lib/matchHousingRoutes.ts';

export const HousingSort = { CONDITIONS: 'conditions', DEADLINE: 'deadline' } as const;

const conditions = [
  MatchStatus.ELIGIBLE,
  MatchStatus.UNKNOWN,
  MatchStatus.INELIGIBLE,
  MatchStatus.CLOSED,
];
const applications = [
  ApplicationStatus.OPEN,
  ApplicationStatus.UPCOMING,
  ApplicationStatus.UNKNOWN,
  ApplicationStatus.CLOSED,
];

export function sortHousingMatches(notices: MyhomeNoticeSummary[], order: string) {
  const deadline = (notice: MyhomeNoticeSummary) =>
    (notice.applicationStatus === ApplicationStatus.OPEN ||
      notice.applicationStatus === ApplicationStatus.UPCOMING) &&
    Number.isFinite(notice.deadline)
      ? notice.deadline!
      : Number.MAX_SAFE_INTEGER;

  return notices.toSorted((a, b) => {
    if (order === HousingSort.DEADLINE) return deadline(a) - deadline(b);
    return (
      conditions.indexOf(a.match?.status ?? MatchStatus.UNKNOWN) -
        conditions.indexOf(b.match?.status ?? MatchStatus.UNKNOWN) ||
      applications.indexOf(a.applicationStatus ?? ApplicationStatus.UNKNOWN) -
        applications.indexOf(b.applicationStatus ?? ApplicationStatus.UNKNOWN) ||
      (a.applicationStatus === ApplicationStatus.OPEN ? deadline(a) - deadline(b) : 0)
    );
  });
}
