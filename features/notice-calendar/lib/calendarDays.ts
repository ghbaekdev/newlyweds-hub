import type { CalendarNotice } from '../model/types.ts';

export type CalendarDay = {
  opens: CalendarNotice[];
  closes: CalendarNotice[];
  /** 관심 공고가 그날 갖는 일정 */
  mine: { notice: CalendarNotice; label: string }[];
};

const OPEN_LABEL = '접수 시작';
const CLOSE_LABEL = '접수 마감';

export function calendarDays(notices: CalendarNotice[]): Map<string, CalendarDay> {
  const days = new Map<string, CalendarDay>();
  const day = (on: string) => {
    let found = days.get(on);
    if (!found) {
      found = { opens: [], closes: [], mine: [] };
      days.set(on, found);
    }
    return found;
  };

  for (const notice of notices) {
    if (notice.opensOn) day(notice.opensOn).opens.push(notice);
    if (notice.closesOn) day(notice.closesOn).closes.push(notice);
    if (!notice.saved) continue;
    if (notice.stages.length > 0) {
      for (const stage of notice.stages) day(stage.on).mine.push({ notice, label: stage.label });
      continue;
    }
    if (notice.opensOn) day(notice.opensOn).mine.push({ notice, label: OPEN_LABEL });
    if (notice.closesOn) day(notice.closesOn).mine.push({ notice, label: CLOSE_LABEL });
  }
  return days;
}

/** 그 달에 원래 있던 일정을 필터가 모두 뺐는지. 원래 빈 달은 아니다 */
export function isMonthFilteredOut(
  all: ReadonlyMap<string, CalendarDay>,
  filtered: ReadonlyMap<string, CalendarDay>,
  month: string,
) {
  const hasDay = (days: ReadonlyMap<string, CalendarDay>) =>
    [...days.keys()].some((date) => date.startsWith(month));
  return hasDay(all) && !hasDay(filtered);
}

/** 일정이 있는 가장 이른 달과 늦은 달. 오늘의 달은 항상 포함한다 */
export function calendarMonthRange(
  notices: CalendarNotice[],
  today: string,
): { from: string; to: string } {
  let from = today.slice(0, 7);
  let to = from;
  const include = (on: string | null) => {
    if (!on) return;
    const month = on.slice(0, 7);
    if (month < from) from = month;
    if (month > to) to = month;
  };
  for (const notice of notices) {
    include(notice.opensOn);
    include(notice.closesOn);
    for (const stage of notice.stages) include(stage.on);
  }
  return { from, to };
}
