'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { startTransition, useOptimistic } from 'react';

import { loginPath } from '@/shared/lib/auth/loginPath';

import { calendarDays, calendarMonthRange, isMonthFilteredOut } from '../lib/calendarDays';
import {
  calendarHref,
  calendarSearchParams,
  clearCalendarFilters,
  filterCalendarNotices,
  moveToMonth,
  usableCalendarView,
} from '../lib/calendarSearchParams';
import type { CalendarView } from '../lib/calendarSearchParams';
import type { CalendarNotice } from '../model/types';
import CalendarDayPanel from './CalendarDayPanel';
import CalendarFilters from './CalendarFilters';
import CalendarMonth from './CalendarMonth';

type Props = {
  notices: CalendarNotice[];
  /** 한국 날짜(YYYY-MM-DD) */
  today: string;
  signedIn: boolean;
  hasConditions: boolean;
  /** 맞춤 조건을 불러오지 못했는지 */
  conditionsFailed: boolean;
  /** 관심 공고를 불러오지 못했는지 */
  savedFailed: boolean;
};

export default function NoticeCalendar({
  notices,
  today,
  signedIn,
  hasConditions,
  conditionsFailed,
  savedFailed,
}: Props) {
  const router = useRouter();
  const range = calendarMonthRange(notices, today);
  const savedVisible = signedIn && !savedFailed;
  const urlView = usableCalendarView(calendarSearchParams(useSearchParams(), today), {
    range,
    today,
    canFilterSaved: savedVisible,
    canFilterConditions: signedIn && hasConditions && !conditionsFailed,
  });
  // 주소가 바뀌기를 기다리지 않고 먼저 그린다. 방향키로 달을 넘길 때 초점이 새 달의 날짜로 이어진다.
  const [view, setView] = useOptimistic(urlView);
  const visibleNotices = filterCalendarNotices(notices, view);
  const days = calendarDays(visibleNotices);
  const monthFilteredOut = isMonthFilteredOut(calendarDays(notices), days, view.month);

  function changeView(next: CalendarView) {
    startTransition(() => {
      setView(next);
      router.replace(calendarHref(next, today), { scroll: false });
    });
  }

  function resetFilters() {
    changeView(clearCalendarFilters(view));
  }

  return (
    <div className="grid min-w-0 gap-5 sm:gap-6">
      <CalendarFilters
        view={view}
        today={today}
        signedIn={signedIn}
        hasConditions={hasConditions}
        conditionsFailed={conditionsFailed}
        savedFailed={savedFailed}
        onChange={changeView}
        onReset={resetFilters}
      />
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_21.5rem] lg:gap-10">
        <CalendarMonth
          notices={visibleNotices}
          days={days}
          month={view.month}
          date={view.date}
          range={range}
          today={today}
          savedVisible={savedVisible}
          onMonthChange={(month) => changeView(moveToMonth(view, month, today))}
          onDateChange={(date) => changeView({ ...view, month: date.slice(0, 7), date })}
        />
        <CalendarDayPanel
          day={days.get(view.date)}
          date={view.date}
          today={today}
          loginHref={signedIn ? null : loginPath(calendarHref(view, today))}
          savedFailed={savedFailed}
          monthFilteredOut={monthFilteredOut}
          onReset={resetFilters}
        />
      </div>
    </div>
  );
}
