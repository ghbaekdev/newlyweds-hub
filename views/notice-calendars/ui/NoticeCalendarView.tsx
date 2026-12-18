import Link from 'next/link';

import type { CalendarNotice } from '@/features/notice-calendar/model/types';
import NoticeCalendar from '@/features/notice-calendar/ui/NoticeCalendar';

import { loginPath } from '@/shared/lib/auth/loginPath';
import PageHeading from '@/shared/ui/PageHeading';

type Props = {
  notices: CalendarNotice[];
  /** 한국 날짜(YYYY-MM-DD) */
  today: string;
  fetchedAt: string;
  signedIn: boolean;
  hasConditions: boolean;
  /** 맞춤 조건을 불러오지 못했는지 */
  conditionsFailed: boolean;
  /** 관심 공고를 불러오지 못했는지 */
  savedFailed: boolean;
  /** 청약홈 공고를 불러오지 못해 공급기관 공고만 있는지 */
  applyhomeMissing: boolean;
};

const calendarFeedPath = '/my-page?tab=alerts#calendar-feed';

export default function NoticeCalendarView({ fetchedAt, applyhomeMissing, ...calendar }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <PageHeading title="공고 캘린더" description="임대·분양 공고의 접수 일정을 날짜로 봐요.">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link
              href={calendar.signedIn ? calendarFeedPath : loginPath(calendarFeedPath)}
              className="text-hub-accent inline-flex min-h-11 items-center text-sm font-semibold hover:underline"
            >
              내 캘린더에 연결
            </Link>
            <p className="text-hub-muted flex items-center gap-1.5 text-sm">
              업데이트
              <time dateTime={fetchedAt}>
                {new Intl.DateTimeFormat('ko-KR', {
                  dateStyle: 'medium',
                  timeZone: 'Asia/Seoul',
                }).format(new Date(fetchedAt))}
              </time>
            </p>
          </div>
        </PageHeading>
        {applyhomeMissing && (
          <p role="status" className="bg-hub-filter-surface mb-4 rounded-md px-4 py-3 text-sm">
            청약홈 공고를 불러오지 못했어요. 공급기관 공고만 보여드려요.
          </p>
        )}
        <NoticeCalendar {...calendar} />
      </div>
    </main>
  );
}
