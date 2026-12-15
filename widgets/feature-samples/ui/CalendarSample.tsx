import { Star } from 'lucide-react';

import { NoticeTone } from '@/features/notice-calendar/lib/noticeTone';
import { toneClass } from '@/features/notice-calendar/ui/CalendarBar';

import { cn } from '@/shared/lib/cn';

import SampleFigure from './SampleFigure';

type Day = { date: number; opens?: number; closes?: number; saved?: boolean };
type Bar = { title: string; tone: NoticeTone; place: string; saved?: boolean };

const weekdays = ['일', '월', '화', '수', '목', '금', '토'] as const;
const today = 15;
/** place는 막대가 놓일 줄과 칸, 이어지는 쪽의 모서리 */
const weeks: { days: Day[]; bars: Bar[] }[] = [
  {
    days: [
      { date: 13 },
      { date: 14, opens: 1 },
      { date: 15, opens: 1, saved: true },
      { date: 16 },
      { date: 17, closes: 1, saved: true },
      { date: 18, opens: 1 },
      { date: 19 },
    ],
    bars: [
      { title: '행복주택', tone: NoticeTone.HAPPY, place: 'col-[2/8] row-1 mr-0 rounded-r-none' },
      {
        title: '신혼 매입임대',
        tone: NoticeTone.PURCHASE,
        place: 'col-[3/6] row-2',
        saved: true,
      },
      {
        title: '장기전세',
        tone: NoticeTone.JEONSE,
        place: 'col-[6/8] row-2 mr-0 rounded-r-none',
      },
    ],
  },
  {
    days: [
      { date: 20 },
      { date: 21, closes: 1 },
      { date: 22, opens: 1 },
      { date: 23, closes: 1 },
      { date: 24, closes: 1 },
      { date: 25 },
      { date: 26 },
    ],
    bars: [
      { title: '행복주택', tone: NoticeTone.HAPPY, place: 'col-[1/3] row-1 ml-0 rounded-l-none' },
      { title: '공공분양', tone: NoticeTone.PUBLIC_SALE, place: 'col-[3/6] row-1' },
      { title: '장기전세', tone: NoticeTone.JEONSE, place: 'col-[1/5] row-2 ml-0 rounded-l-none' },
    ],
  },
];

/** 실제 캘린더처럼 넓은 화면은 접수 기간 막대, 좁은 화면은 날짜별 공고 수를 보여준다. */
export default function CalendarSample() {
  return (
    <SampleFigure caption="공고 캘린더의 예시 그림이에요. 실제 일정이 아니에요.">
      <div
        role="img"
        aria-label="공고의 접수 기간이 날짜에 표시되고, 관심 공고에는 별이 붙은 달력"
        className="border-hub-line overflow-hidden rounded-xl border bg-white tabular-nums"
      >
        <div className="text-hub-muted grid grid-cols-7 py-1.5 text-center text-xs font-semibold">
          {weekdays.map((weekday) => (
            <span key={weekday}>{weekday}</span>
          ))}
        </div>
        {weeks.map(({ days, bars }) => (
          <div key={days[0].date} className="border-hub-line border-t lg:pb-3">
            <div className="grid grid-cols-7">
              {days.map(({ date, opens, closes, saved }) => (
                <div
                  key={date}
                  className="flex min-h-18 flex-col items-center py-1.5 text-[0.6875rem] leading-[1.35] font-semibold lg:min-h-0"
                >
                  <span
                    className={cn(
                      'relative grid size-7 place-items-center rounded-full text-sm',
                      date === today && 'bg-hub-accent text-white',
                    )}
                  >
                    {date}
                    {saved && (
                      <Star className="text-hub-accent absolute -top-0.5 -right-2 size-2.5 fill-current lg:hidden" />
                    )}
                  </span>
                  {opens && <span className="text-hub-filter-blue lg:hidden">시작 {opens}</span>}
                  {closes && <span className="text-[#b8245a] lg:hidden">마감 {closes}</span>}
                </div>
              ))}
            </div>
            <div className="hidden auto-rows-[2rem] grid-cols-7 lg:grid">
              {bars.map(({ title, tone, place, saved }) => (
                <span
                  key={title}
                  className={cn(
                    'mx-1 mb-1 flex min-w-0 items-center gap-1.5 rounded-md px-1.5 text-[0.8125rem] font-semibold',
                    saved ? 'bg-hub-accent text-white' : toneClass[tone].surface,
                    place,
                  )}
                >
                  {saved ? (
                    <Star className="size-3 shrink-0 fill-current" />
                  ) : (
                    <span className={cn('size-2 shrink-0 rounded-[2px]', toneClass[tone].mark)} />
                  )}
                  <span className="truncate">{title}</span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </SampleFigure>
  );
}
