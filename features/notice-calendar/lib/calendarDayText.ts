import type { CalendarNotice } from '../model/types';
import type { CalendarDay } from './calendarDays';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 2026-12 → 2026년 12월 */
export function monthLabel(month: string) {
  const [year, number] = month.split('-').map(Number);
  return `${year}년 ${number}월`;
}

/** 2026-12-15 → 12월 15일 화요일 */
export function dayLabel(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${month}월 ${day}일 ${weekday}요일`;
}

/** 달력 칸의 접근성 이름. 없는 일정은 말하지 않는다 */
export function cellLabel(date: string, day: CalendarDay | undefined) {
  return [
    dayLabel(date),
    day?.opens.length && `접수 시작 ${day.opens.length}건`,
    day?.closes.length && `접수 마감 ${day.closes.length}건`,
    day?.mine.length && `관심 공고 일정 ${day.mine.length}건`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** 선택한 날의 건수 한 줄. 접수 마감 2건 · 접수 시작 1건 */
export function daySummary(day: CalendarDay | undefined) {
  return `접수 마감 ${day?.closes.length ?? 0}건 · 접수 시작 ${day?.opens.length ?? 0}건`;
}

const shortDate = (date: string | null) => date?.slice(5).replace('-', '.') ?? '';

/** 종류 · 유형 · 지역 · 접수 기간 */
export function noticeMeta({
  kind,
  typeLabel,
  location,
  opensOn,
  closesOn,
}: Pick<CalendarNotice, 'kind' | 'typeLabel' | 'location' | 'opensOn' | 'closesOn'>) {
  return [kind, typeLabel, location, `${shortDate(opensOn)}~${shortDate(closesOn)}`]
    .filter(Boolean)
    .join(' · ');
}
