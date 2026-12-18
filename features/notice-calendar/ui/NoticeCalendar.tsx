'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { startTransition, useOptimistic, useState } from 'react';

import {
  conditionsEntryPath,
  ConditionsOrigin,
} from '@/features/household-profiles/lib/conditionsOrigin';
import ConditionsInvite from '@/features/household-profiles/ui/ConditionsInvite';

import { loginPath } from '@/shared/lib/auth/loginPath';
import { cn } from '@/shared/lib/cn';

import { calendarDays, calendarMonthRange, isMonthFilteredOut } from '../lib/calendarDays';
import {
  calendarHref,
  calendarSearchParams,
  clearCalendarFilters,
  filterCalendarNotices,
  moveToMonth,
  toCalendarSearch,
  usableCalendarView,
} from '../lib/calendarSearchParams';
import type { CalendarView } from '../lib/calendarSearchParams';
import type { CalendarNotice } from '../model/types';
import CalendarDayList from './CalendarDayList';
import CalendarDayPanel from './CalendarDayPanel';
import CalendarDaySheet from './CalendarDaySheet';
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

/** 넓은 화면의 캘린더는 스크롤이 거의 없으니 잠시 둘러본 뒤에도 조건 입력을 권한다. */
const INVITE_AFTER_MS = 10_000;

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
    canFilterConditions: hasConditions && !conditionsFailed,
  });
  // 주소가 바뀌기를 기다리지 않고 먼저 그린다. 방향키로 달을 넘길 때 초점이 새 달의 날짜로 이어진다.
  const [view, setView] = useOptimistic(urlView);
  // 좁은 화면에서는 목록이 달력 아래로 밀려 안 보인다. 날짜를 누르면 시트로 올린다.
  const [sheetOpen, setSheetOpen] = useState(false);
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
      {!hasConditions && !conditionsFailed && (
        <ConditionsInvite
          continuePath={conditionsEntryPath(
            ConditionsOrigin.CALENDAR,
            toCalendarSearch(view, today),
          )}
          noticeRegions={notices.map((notice) => notice.regions)}
          origin={ConditionsOrigin.CALENDAR}
          revealAfterMs={INVITE_AFTER_MS}
        />
      )}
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
          onDateChange={(date) => {
            setSheetOpen(true);
            changeView({ ...view, month: date.slice(0, 7), date });
          }}
        />
        {/* 시트가 같은 날을 보여 주는 동안 좁은 화면에서는 아래 목록을 감춘다. 자리는 남겨 화면이 올라갈 수 있게 한다. */}
        <div className={cn('min-w-0 lg:contents', sheetOpen && 'max-lg:invisible')}>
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
      <CalendarDaySheet
        open={sheetOpen}
        date={view.date}
        day={days.get(view.date)}
        onClose={() => setSheetOpen(false)}
      >
        <CalendarDayList
          day={days.get(view.date)}
          monthFilteredOut={monthFilteredOut}
          onReset={resetFilters}
        />
      </CalendarDaySheet>
    </div>
  );
}
