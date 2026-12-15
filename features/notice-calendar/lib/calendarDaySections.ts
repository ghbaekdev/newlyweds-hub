import type { CalendarNotice } from '../model/types';
import type { CalendarDay } from './calendarDays';

type Section = {
  title: string;
  /** stage는 관심 공고의 그날 일정 이름. 그 밖의 구역에서는 null */
  rows: { notice: CalendarNotice; stage: string | null }[];
};

/** 선택한 날 목록의 구역. 관심 공고로 보인 공고는 뒤 구역에서 빼고, 빈 구역은 만들지 않는다 */
export function daySections(day: CalendarDay | undefined): Section[] {
  if (!day) return [];
  const shown = new Set(day.mine.map(({ notice }) => notice.key));
  const others = (notices: CalendarNotice[]) =>
    notices.filter(({ key }) => !shown.has(key)).map((notice) => ({ notice, stage: null }));
  return [
    {
      title: '내 관심 공고',
      rows: day.mine.map(({ notice, label }) => ({ notice, stage: label })),
    },
    { title: shown.size > 0 ? '그 밖의 접수 마감' : '접수 마감', rows: others(day.closes) },
    { title: '접수 시작', rows: others(day.opens) },
  ].filter(({ rows }) => rows.length > 0);
}
