const DAY = 86_400_000;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** YYYY-MM-DD 두 날 사이의 날 수. to가 나중이면 양수 */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY);
}

/** 2026-12-19 → 12월 19일(토) */
export function formatAlertDate(date: string) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
}
