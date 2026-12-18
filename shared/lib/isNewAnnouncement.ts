import { DAY_MS } from './calendarDate.ts';

/** 새 공고로 표시하는 기간. 오늘을 포함한다. */
const NEW_DAYS = 7;

/** 공고일이 최근 NEW_DAYS일 안인지. 날짜는 한국 날짜 YYYY-MM-DD */
export function isNewAnnouncement(announceDate: string | null, today: string) {
  if (!announceDate) return false;
  const age = (Date.parse(today) - Date.parse(announceDate)) / DAY_MS;
  return age >= 0 && age < NEW_DAYS;
}
