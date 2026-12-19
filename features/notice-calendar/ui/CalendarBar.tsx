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
  /** 접힌 주에 있는지 */
  folded: boolean;
};

/** surface는 막대 바탕, mark는 유형을 알리는 진한 네모 */
export const toneClass: Record<NoticeTone, { surface: string; mark: string }> = {
  [NoticeTone.HAPPY]: { surface: 'bg-[#fff1dc]', mark: 'bg-[#f08c00]' },
  [NoticeTone.PURCHASE]: { surface: 'bg-[#e3f7e8]', mark: 'bg-[#2b9a4b]' },
  [NoticeTone.PUBLIC_RENTAL]: { surface: 'bg-[#ddf5f6]', mark: 'bg-[#0c97a5]' },
  [NoticeTone.JEONSE]: { surface: 'bg-[#efe9ff]', mark: 'bg-[#7b51e0]' },
  [NoticeTone.PUBLIC_SALE]: { surface: 'bg-[#e2edff]', mark: 'bg-[#3478f0]' },
  [NoticeTone.NEWLYWED_TOWN]: { surface: 'bg-[#fce8fa]', mark: 'bg-[#c13bb8]' },
  [NoticeTone.PRIVATE_SALE]: { surface: 'bg-[#ffe7ec]', mark: 'bg-[#e5476d]' },
  [NoticeTone.OTHER]: { surface: 'bg-[#fbf5cd]', mark: 'bg-[#c9a500]' },
};

/** 지역까지 넣을 수 있는 칸 수 */
const PLACE_MIN_DAYS = 3;

/** 접수 기간 막대. 키보드로는 선택한 날 목록의 같은 링크를 쓴다. */
export default function CalendarBar({ bar, past, folded }: Props) {
  const { notice, label, start, end, lane, continued, continues } = bar;
  const { surface, mark } = toneClass[noticeTone(notice)];
  const highlighted = notice.saved && !past;

  return (
    <Link
      href={notice.href}
      prefetch={false}
      tabIndex={-1}
      title={`${notice.title}\n${noticeMeta(notice)}`}
      style={{
        gridColumn: `${start + 1} / ${end + 2}`,
        gridRow: lane + 1,
        // 펼칠 때만 위에서부터 차례로 나타나고, 접을 때는 한꺼번에 사라진다.
        transitionDelay: folded ? '0ms' : `${Math.min(lane * 14, 220)}ms`,
      }}
      className={cn(
        'text-hub-ink relative mx-1 mb-1 flex min-w-0 items-center gap-1.5 rounded-md px-1.5 text-[0.8125rem] font-semibold tracking-[-0.01em] transition-[opacity,translate] duration-300 ease-out hover:brightness-95 motion-reduce:transition-none',
        surface,
        highlighted && 'bg-primary-hover text-white',
        past && 'bg-hub-filter-surface text-hub-muted font-medium',
        folded ? 'pointer-events-none' : 'pointer-events-auto',
        folded && lane > 1 && '-translate-y-2 opacity-0',
        continued && 'ml-0 rounded-l-none',
        continues && 'mr-0 rounded-r-none',
      )}
    >
      {notice.saved ? (
        <Star
          aria-hidden="true"
          className={cn('size-3 shrink-0 fill-current', past && 'text-hub-accent')}
        />
      ) : (
        <span
          aria-hidden="true"
          className={cn('size-2 shrink-0 rounded-[2px]', past ? 'bg-[#b4bcc6]' : mark)}
        />
      )}
      <span className="truncate">
        {label && `${label} `}
        {barTitle(notice.title)}
        {end - start + 1 >= PLACE_MIN_DAYS && (
          <span className={cn('ml-1.5 font-normal', !highlighted && 'text-hub-muted')}>
            {barPlace(notice.location)}
          </span>
        )}
      </span>
    </Link>
  );
}
