import Link from 'next/link';

import Badge from '@/shared/ui/Badge';

import type { CalendarDay } from '../lib/calendarDays';
import { dayLabel, daySummary } from '../lib/calendarDayText';
import CalendarDayList from './CalendarDayList';

type Props = {
  day: CalendarDay | undefined;
  /** YYYY-MM-DD */
  date: string;
  today: string;
  /** 로그인했으면 null */
  loginHref: string | null;
  savedFailed: boolean;
  /** 필터 때문에 이 달에 남은 공고가 없는지 */
  monthFilteredOut: boolean;
  onReset: () => void;
};

/** 선택한 날의 공고 목록. */
export default function CalendarDayPanel({
  day,
  date,
  today,
  loginHref,
  savedFailed,
  monthFilteredOut,
  onReset,
}: Props) {
  return (
    <section
      aria-labelledby="calendar-day-heading"
      className="hub-card p-5 sm:p-7 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto"
    >
      <div aria-live="polite" className="mb-4">
        <h2
          id="calendar-day-heading"
          className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em] sm:text-xl"
        >
          {dayLabel(date)}
          {date === today && (
            <Badge className="bg-primary px-1.5 py-0.5 tracking-normal text-white">오늘</Badge>
          )}
        </h2>
        <p className="text-hub-muted mt-0.5 text-sm tabular-nums">{daySummary(day)}</p>
      </div>
      {loginHref && (
        <p className="bg-hub-filter-surface text-hub-muted mb-5 rounded-2xl px-4 py-3.5 text-sm leading-relaxed">
          로그인하면 관심 공고의 특별공급·순위별 접수·발표·계약 일정이 달력에 따로 보여요.{' '}
          <Link
            href={loginHref}
            prefetch={false}
            className="text-hub-accent font-semibold underline underline-offset-3"
          >
            로그인
          </Link>
        </p>
      )}
      {savedFailed && (
        <p
          role="status"
          className="bg-hub-filter-surface text-hub-muted mb-5 rounded-2xl px-4 py-3.5 text-sm"
        >
          관심 공고를 불러오지 못했어요.
        </p>
      )}
      <CalendarDayList day={day} monthFilteredOut={monthFilteredOut} onReset={onReset} />
    </section>
  );
}
