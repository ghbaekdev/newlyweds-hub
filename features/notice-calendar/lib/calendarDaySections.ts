import type { CalendarNotice } from '../model/types';
import type { CalendarDay } from './calendarDays';

const CELL_STAGE_LIMIT = 2;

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

/**
 * 제목 앞의 [정정공고]·(지역) 같은 머리말과 연도.
 * 두 자리는 21~29년만 연도로 본다. 10년·20년·30년·50년은 임대 기간이라 남긴다.
 */
const TITLE_PREFIX = /^(?:\s*(?:\[[^\]]*\]|\([^)]*\)))*\s*(?:(?:20\d{2}|2[1-9])년도?\s+)?/;

/** 칸이 좁아 공고를 구별해 주지 않는 앞부분은 뺀다. 남는 글자가 없으면 그대로 둔다 */
function shortTitle(title: string) {
  return title.replace(TITLE_PREFIX, '') || title;
}

/** 접수 시작 → 시작, 1순위(해당지역) → 1순위. 전체 이름은 선택한 날 목록에 있다 */
function shortStage(label: string) {
  return label.replace(/^(?:접수|당첨자) /, '').replace(/\([^)]*\)/, '');
}

/** 달력 칸에 이름으로 올릴 관심 공고 일정과 넘친 개수 */
export function cellStages(mine: CalendarDay['mine']) {
  return {
    shown: mine.slice(0, CELL_STAGE_LIMIT).map(({ notice, label }) => ({
      key: `${notice.key}-${label}`,
      label: shortStage(label),
      title: shortTitle(notice.title),
    })),
    more: Math.max(mine.length - CELL_STAGE_LIMIT, 0),
  };
}
