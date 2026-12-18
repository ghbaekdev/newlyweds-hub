import { WEEKDAYS } from '../../../shared/lib/calendarDate.ts';

/** 2026-12-19 → 12월 19일(토) */
export function formatAlertDate(date: string) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
}
