import { Star } from 'lucide-react';
import Link from 'next/link';

import { cn } from '@/shared/lib/cn';

import { barPlace, barTitle } from '../lib/barText';
import type { WeekBar } from '../lib/calendarBars';
import { noticeMeta } from '../lib/calendarDayText';
import { NoticeTone, noticeTone } from '../lib/noticeTone';

type Props = {
  bar: WeekBar;
  /** 이미 끝난 일정인지 */
  past: boolean;
};

export const toneClass: Record<NoticeTone, string> = {
  [NoticeTone.HAPPY]: 'bg-[#ffe8c7] text-[#7a4100]',
  [NoticeTone.PURCHASE]: 'bg-[#d3f2dc] text-[#125a32]',
  [NoticeTone.PUBLIC_RENTAL]: 'bg-[#cdf0f2] text-[#0a5360]',
  [NoticeTone.JEONSE]: 'bg-[#e6ddff] text-[#4c2aa3]',
  [NoticeTone.PUBLIC_SALE]: 'bg-[#d6e5ff] text-[#1b469c]',
  [NoticeTone.NEWLYWED_TOWN]: 'bg-[#fbdcf7] text-[#7d1c78]',
  [NoticeTone.PRIVATE_SALE]: 'bg-[#ffdbe2] text-[#97193b]',
  [NoticeTone.OTHER]: 'bg-[#f8efb4] text-[#5f4d00]',
};

/** 지역까지 넣을 수 있는 칸 수 */
const PLACE_MIN_DAYS = 3;

/** 접수 기간 막대. 키보드로는 선택한 날 목록의 같은 링크를 쓴다. */
export default function CalendarBar({ bar, past }: Props) {
  const { notice, label, start, end, lane, continued, continues } = bar;

  return (
    <Link
      href={notice.href}
      prefetch={false}
      tabIndex={-1}
      title={`${notice.title}\n${noticeMeta(notice)}`}
      style={{ gridColumn: `${start + 1} / ${end + 2}`, gridRow: lane + 2 }}
      className={cn(
        'relative mx-1 mb-[3px] flex min-w-0 items-center gap-1 rounded-[5px] px-1.5 text-xs font-medium hover:brightness-95',
        notice.saved ? 'bg-hub-accent text-white' : toneClass[noticeTone(notice)],
        past && 'saturate-[.6]',
        continued && 'ml-0 rounded-l-none',
        continues && 'mr-0 rounded-r-none',
      )}
    >
      {notice.saved && <Star aria-hidden="true" className="size-2.5 shrink-0 fill-current" />}
      <span className="truncate">
        {label && <b className="font-bold">{label} </b>}
        {barTitle(notice.title)}
        {end - start + 1 >= PLACE_MIN_DAYS && (
          <span className="ml-1.5 font-normal">{barPlace(notice.location)}</span>
        )}
      </span>
    </Link>
  );
}
