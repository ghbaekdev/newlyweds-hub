/** 조건 입력을 시작한 화면. 저장하거나 나가면 그 화면으로 돌아간다. */
export const ConditionsOrigin = {
  HOUSING: 'housing',
  MAP: 'map',
  CALENDAR: 'calendar',
} as const;
export type ConditionsOrigin = (typeof ConditionsOrigin)[keyof typeof ConditionsOrigin];

/** 지도·캘린더에서 조건 입력으로 가는 주소. `search`는 돌아갈 화면의 검색 파라미터 */
export function conditionsEntryPath(
  from: typeof ConditionsOrigin.MAP | typeof ConditionsOrigin.CALENDAR,
  search: URLSearchParams,
) {
  const params = new URLSearchParams({ from });
  if (search.size) params.set('back', search.toString());
  return `/my-page/conditions?${params}`;
}
