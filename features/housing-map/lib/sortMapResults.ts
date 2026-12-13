import type { MapNotice } from '../model/types.ts';

export const MapSort = { DEADLINE: 'deadline', LATEST: 'latest' } as const;
export type MapSort = (typeof MapSort)[keyof typeof MapSort];

/** 날짜를 모르는 공고는 뒤로 보낸다. */
const LAST = '9999-12-31';
const FIRST = '0000-01-01';

/**
 * 마감 임박순: 마감일이 이른 순서. 최신순: 접수 시작일이 늦은 순서.
 * 같으면 원래 순서를 지킨다.
 */
export function sortMapResults<T extends { notice: MapNotice }>(entries: T[], sort: MapSort): T[] {
  return entries.toSorted((a, b) =>
    sort === MapSort.DEADLINE
      ? (a.notice.closesOn ?? LAST).localeCompare(b.notice.closesOn ?? LAST)
      : (b.notice.opensOn ?? FIRST).localeCompare(a.notice.opensOn ?? FIRST),
  );
}
