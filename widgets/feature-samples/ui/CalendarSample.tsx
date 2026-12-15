import { Star } from 'lucide-react';

import { cn } from '@/shared/lib/cn';

import SampleFigure from './SampleFigure';

const weekdays = ['일', '월', '화', '수', '목', '금', '토'] as const;
const today = 15;
const days: { date: number; opens?: number; closes?: number; mine?: string }[] = [
  { date: 13 },
  { date: 14, opens: 5, closes: 3 },
  { date: 15, opens: 5, closes: 6 },
  { date: 16, opens: 4, closes: 1 },
  { date: 17, opens: 4, closes: 3, mine: '마감' },
  { date: 18, opens: 7, closes: 2 },
  { date: 19 },
  { date: 20 },
  { date: 21, opens: 2, closes: 7 },
  { date: 22, opens: 2, closes: 1 },
  { date: 23, opens: 5, closes: 8 },
  { date: 24, opens: 8, closes: 7, mine: '시작' },
  { date: 25 },
  { date: 26 },
];

export default function CalendarSample() {
  return (
    <SampleFigure caption="공고 캘린더의 예시 그림이에요. 실제 일정이 아니에요.">
      <div
        role="img"
        aria-label="날짜마다 접수를 시작하고 마감하는 공고 수가 적히고, 관심 공고 일정에는 별이 붙은 달력"
        className="rounded-xl bg-white p-3 tabular-nums sm:p-4"
      >
        <div className="text-hub-muted grid grid-cols-7 pb-1.5 text-center text-xs font-semibold">
          {weekdays.map((weekday) => (
            <span key={weekday}>{weekday}</span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map(({ date, opens, closes, mine }) => (
            <div
              key={date}
              className={cn(
                'border-hub-line flex min-h-24 min-w-0 flex-col items-center gap-1 border-t py-1.5 text-xs sm:min-h-28',
                date === today && 'bg-hub-filter-blue-surface rounded-lg',
              )}
            >
              <span
                className={cn(
                  'grid size-7 place-items-center rounded-full text-sm font-semibold',
                  date === today && 'bg-hub-accent text-white',
                )}
              >
                {date}
              </span>
              {mine && (
                <span className="text-hub-accent bg-hub-filter-blue-hover flex items-center gap-0.5 rounded-[5px] px-1 py-0.5 font-bold">
                  <Star className="size-2.5 shrink-0 fill-current" />
                  {mine}
                </span>
              )}
              <span className="text-hub-muted mt-auto text-center">
                {opens && <span className="block">시작 {opens}</span>}
                {closes && <span className="block">마감 {closes}</span>}
              </span>
            </div>
          ))}
        </div>
      </div>
    </SampleFigure>
  );
}
