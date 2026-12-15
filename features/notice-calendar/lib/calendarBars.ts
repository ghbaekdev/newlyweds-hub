import type { CalendarNotice } from '../model/types.ts';

/** 막대 하나가 덮는 기간. label은 이름 앞에 붙는 일정 이름이고, 접수 기간 전체면 null */
export type NoticeSpan = { notice: CalendarNotice; label: string | null; from: string; to: string };

export type WeekBar = NoticeSpan & {
  /** 0(일)~6(토) */
  start: number;
  end: number;
  lane: number;
  /** 지난주에서 이어지는지, 다음 주로 이어지는지 */
  continued: boolean;
  continues: boolean;
};

/** 이보다 오래 받는 공고는 막대가 달을 덮으므로 시작하는 날과 마감하는 날에만 올린다 */
const MAX_BAR_DAYS = 14;
const DAY_MS = 86_400_000;

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

function spans(
  notice: CalendarNotice,
  name: string | null,
  from: string | null,
  to: string | null,
): NoticeSpan[] {
  const named = (suffix: string) => (name ? `${name} ${suffix}` : suffix);
  const single = (on: string, suffix: string) => ({
    notice,
    label: named(suffix),
    from: on,
    to: on,
  });
  if (from && to && daysBetween(from, to) < MAX_BAR_DAYS)
    return [{ notice, label: name, from, to }];
  return [...(from ? [single(from, '시작')] : []), ...(to ? [single(to, '마감')] : [])];
}

/** 관심 공고의 "1순위 시작"과 "1순위 마감"은 "1순위" 막대 하나로 잇는다 */
function stageSpans(notice: CalendarNotice): NoticeSpan[] {
  return notice.stages.flatMap(({ label, on }) => {
    const name = label.replace(/^당첨자 /, '');
    if (name.endsWith(' 마감')) return [];
    if (!name.endsWith(' 시작')) return [{ notice, label: name, from: on, to: on }];
    const base = name.slice(0, -' 시작'.length);
    const end = notice.stages.find((stage) => stage.label === `${base} 마감`);
    return spans(notice, base, on, end?.on ?? null);
  });
}

export function noticeSpans(notices: CalendarNotice[]): NoticeSpan[] {
  return notices.flatMap((notice) =>
    notice.saved && notice.stages.length > 0
      ? stageSpans(notice)
      : spans(notice, null, notice.opensOn, notice.closesOn),
  );
}

/** 한 주에 걸치는 막대를 겹치지 않는 줄에 놓는다. 관심 공고, 먼저 시작한 공고, 긴 막대 순이다 */
export function weekBars(all: NoticeSpan[], week: string[]): { bars: WeekBar[]; lanes: number } {
  const first = week[0];
  const last = week[week.length - 1];
  const taken: boolean[][] = [];
  const bars = all
    .filter(({ from, to }) => from <= last && to >= first)
    .sort(
      (a, b) =>
        Number(b.notice.saved) - Number(a.notice.saved) ||
        a.from.localeCompare(b.from) ||
        b.to.localeCompare(a.to) ||
        (a.notice.typeLabel ?? '').localeCompare(b.notice.typeLabel ?? ''),
    )
    .map((span) => {
      const start = Math.max(daysBetween(first, span.from), 0);
      const end = Math.min(daysBetween(first, span.to), week.length - 1);
      let lane = taken.findIndex((days) => !days.slice(start, end + 1).some(Boolean));
      if (lane < 0) lane = taken.push(week.map(() => false)) - 1;
      taken[lane].fill(true, start, end + 1);
      return {
        ...span,
        start,
        end,
        lane,
        continued: span.from < first,
        continues: span.to > last,
      };
    });
  return { bars, lanes: taken.length };
}

/** 이번 달을 볼 때 다 지나간 주는 접어 이번 주를 위로 올린다. 다른 달은 접지 않는다 */
export function isFoldableWeek(week: string[], month: string, today: string) {
  return month === today.slice(0, 7) && week[week.length - 1] < today;
}
