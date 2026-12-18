export const DAY_MS = 86_400_000;

/** `Date#getUTCDay()` 순서의 요일 이름 */
export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const;

/** YYYY-MM-DD 두 날 사이의 날 수. to가 나중이면 양수 */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}
