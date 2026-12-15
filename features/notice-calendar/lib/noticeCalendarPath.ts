import { CALENDAR_PATH, toCalendarSearch } from './calendarSearchParams.ts';

/** 그 공고의 날짜로 여는 캘린더 주소. 날짜가 없으면 null */
export function noticeCalendarPath(
  notice: { opensOn: string | null; closesOn: string | null },
  today: string,
): string | null {
  // 접수 전이면 시작일, 접수 중이거나 마감했으면 마감일
  const date =
    notice.opensOn && notice.opensOn > today ? notice.opensOn : (notice.closesOn ?? notice.opensOn);
  if (!date) return null;
  const search = toCalendarSearch(
    { month: date.slice(0, 7), date, kind: null, region: null, saved: false, conditions: false },
    today,
  ).toString();
  return search ? `${CALENDAR_PATH}?${search}` : CALENDAR_PATH;
}
