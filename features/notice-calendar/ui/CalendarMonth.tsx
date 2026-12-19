import { ChevronDown, ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { createContext, useContext, useState } from 'react';
import type { MouseEvent } from 'react';
import { Day, DayButton, DayPicker, Week } from 'react-day-picker';
import type { DayButtonProps, DayProps, WeekProps } from 'react-day-picker';
import { ko } from 'react-day-picker/locale/ko';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';

import { isFoldableWeek, noticeSpans, weekBars } from '../lib/calendarBars';
import type { NoticeSpan } from '../lib/calendarBars';
import type { CalendarDay } from '../lib/calendarDays';
import { cellLabel, monthLabel } from '../lib/calendarDayText';
import { shiftMonth } from '../lib/calendarSearchParams';
import { toDateText, toLocalDate } from '../lib/localDate';
import { NoticeTone } from '../lib/noticeTone';
import type { CalendarNotice } from '../model/types';
import CalendarBar, { toneClass } from './CalendarBar';

type Props = {
  /** 필터를 거친 공고 */
  notices: CalendarNotice[];
  days: Map<string, CalendarDay>;
  /** YYYY-MM */
  month: string;
  /** 선택한 날 YYYY-MM-DD */
  date: string;
  range: { from: string; to: string };
  today: string;
  /** 관심 공고 일정이 달력에 올라와 있는지 */
  savedVisible: boolean;
  onMonthChange: (month: string) => void;
  onDateChange: (date: string) => void;
};

const navButtonClass =
  'text-hub-muted enabled:hover:bg-hub-filter-surface grid size-11 cursor-pointer place-items-center rounded-xl disabled:cursor-not-allowed disabled:opacity-35';

const toMonthDate = (month: string) => toLocalDate(`${month}-01`);

// DayPicker에 넘기는 컴포넌트는 매번 새로 만들면 칸이 다시 붙어 초점을 잃는다. 밖에 두고 내용은 context로 받는다.
const CellContext = createContext<{
  days: Map<string, CalendarDay>;
  spans: NoticeSpan[];
  today: string;
  month: string;
  /** 펼쳐 둔 지난주의 첫날 */
  openWeeks: string[];
  onToggleWeek: (firstDate: string) => void;
}>({
  days: new Map(),
  spans: [],
  today: '',
  month: '',
  openWeeks: [],
  onToggleWeek: () => {},
});
const components = { Day: CalendarDayCell, DayButton: CalendarCell, Week: CalendarWeek };

/** 한 달 격자. 방향키 이동과 선택은 DayPicker가 맡고 칸 내용만 바꿔 그린다. */
export default function CalendarMonth({
  notices,
  days,
  month,
  date,
  range,
  today,
  savedVisible,
  onMonthChange,
  onDateChange,
}: Props) {
  const [openWeeks, setOpenWeeks] = useState<string[]>([]);

  function toggleWeek(firstDate: string) {
    setOpenWeeks((weeks) =>
      weeks.includes(firstDate)
        ? weeks.filter((week) => week !== firstDate)
        : [...weeks, firstDate],
    );
  }

  return (
    <section aria-label="월간 달력" className="hub-card p-3 sm:p-6">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
        <div className="flex items-center">
          <h2 className="mr-1 min-w-30 text-lg font-bold tracking-[-0.02em] tabular-nums max-sm:pl-1 sm:text-xl">
            {monthLabel(month)}
          </h2>
          <Button
            type="button"
            aria-label="이전 달"
            disabled={month <= range.from}
            onClick={() => onMonthChange(shiftMonth(month, -1))}
            className={navButtonClass}
          >
            <ChevronLeft aria-hidden="true" className="size-4.5" />
          </Button>
          <Button
            type="button"
            aria-label="다음 달"
            disabled={month >= range.to}
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            className={navButtonClass}
          >
            <ChevronRight aria-hidden="true" className="size-4.5" />
          </Button>
          <Button
            type="button"
            onClick={() => onDateChange(today)}
            className="bg-hub-filter-surface hover:bg-hub-filter-hover ml-1 min-h-11 cursor-pointer rounded-xl px-3.5 text-sm font-semibold"
          >
            오늘
          </Button>
        </div>
        <ul className="text-hub-muted my-1.5 hidden flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8125rem] lg:flex">
          {savedVisible && (
            <li className="inline-flex items-center gap-1">
              <Star aria-hidden="true" className="text-hub-accent size-3 fill-current" />
              관심 공고
            </li>
          )}
          {Object.values(NoticeTone).map((tone) => (
            <li key={tone} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn('size-2.5 rounded-[3px]', toneClass[tone].mark)}
              />
              {tone}
            </li>
          ))}
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-[#b4bcc6]" />
            종료
          </li>
        </ul>
      </div>
      <CellContext
        value={{
          days,
          spans: noticeSpans(notices),
          today,
          month,
          openWeeks,
          onToggleWeek: toggleWeek,
        }}
      >
        <DayPicker
          mode="single"
          required
          locale={ko}
          weekStartsOn={0}
          showOutsideDays
          hideNavigation
          today={toLocalDate(today)}
          month={toMonthDate(month)}
          startMonth={toMonthDate(range.from)}
          endMonth={toMonthDate(range.to)}
          onMonthChange={(next) => onMonthChange(toDateText(next).slice(0, 7))}
          selected={toLocalDate(date)}
          onSelect={(next) => onDateChange(toDateText(next))}
          components={components}
          classNames={{
            month_caption: 'hidden',
            month_grid: 'block overflow-clip [&>thead]:block',
            weekdays: 'bg-hub-filter-surface grid grid-cols-7 rounded-[0.625rem]',
            weekday:
              'text-hub-muted py-1 text-center text-[0.8125rem] font-semibold lg:px-2 lg:py-1.5 lg:text-left',
            weeks: 'block',
            week: 'border-hub-canvas grid grid-cols-7 border-b last:border-b-0 lg:min-h-26 lg:grid-rows-[2.5rem_minmax(0.5rem,1fr)]',
            day: 'border-hub-canvas row-[1/-1] flex min-w-0 lg:border-l lg:first:border-l-0',
          }}
        />
      </CellContext>
      <p className="text-hub-subtle mt-2 px-2 pb-1 text-[0.8125rem] lg:hidden">
        {savedVisible
          ? '그날 접수를 시작하고 마감하는 공고 수예요. 별은 내 관심 공고 일정이에요.'
          : '그날 접수를 시작하고 마감하는 공고 수예요.'}
      </p>
    </section>
  );
}

/** 줄을 grid로 그리면 표의 줄 역할이 사라질 수 있어 역할을 직접 적는다. 막대는 날짜 칸 위에 겹쳐 놓는다. */
function CalendarWeek({ children, className, ...props }: WeekProps) {
  const { spans, today, month, openWeeks, onToggleWeek } = useContext(CellContext);
  const dates = props.week.days.map(({ isoDate }) => isoDate);
  const { bars, lanes } = weekBars(spans, dates);
  const past = isFoldableWeek(dates, month, today);
  const foldable = past && lanes > 0;
  const folded = foldable && !openWeeks.includes(dates[0]);
  const count = new Set(bars.map(({ notice }) => notice.key)).size;

  function toggle(event: MouseEvent<HTMLButtonElement>) {
    const week = event.currentTarget.closest('tr');
    // 길게 내려간 채 접으면 보던 자리가 사라지므로 접은 주로 돌아간다.
    if (!folded && week && week.getBoundingClientRect().top < 0) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      week.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
    }
    onToggleWeek(dates[0]);
  }

  return (
    <Week role="row" {...props} className={cn(className, past && 'lg:min-h-0')}>
      {children}
      {/* 막대 사이의 빈 곳을 누르면 아래 날짜 칸이 눌리게 한다 */}
      <td
        colSpan={7}
        aria-hidden={!foldable}
        style={{ height: folded ? '4rem' : `${lanes * 2 + (foldable ? 3 : 0.5)}rem` }}
        className="pointer-events-none relative col-span-full row-start-2 hidden overflow-clip transition-[height] duration-500 ease-[cubic-bezier(0.4,0,0.1,1)] motion-reduce:transition-none lg:block"
      >
        {/* 같은 내용이 날짜 칸의 이름과 선택한 날 목록에 있어 보조 기술에는 숨긴다 */}
        <div aria-hidden="true" className="grid auto-rows-[2rem] grid-cols-7">
          {bars.map((bar) => (
            <CalendarBar
              key={`${bar.notice.key}-${bar.label}-${bar.from}`}
              bar={bar}
              past={bar.to < today}
              folded={folded}
            />
          ))}
        </div>
        {foldable && (
          <>
            <div
              aria-hidden="true"
              className={cn(
                'absolute inset-x-0 bottom-0 h-16 bg-linear-to-b from-white/20 to-white to-85% transition-opacity duration-300 motion-reduce:transition-none',
                !folded && 'opacity-0',
              )}
            />
            <div className="absolute inset-0 flex items-end justify-center pb-2">
              <Button
                type="button"
                aria-expanded={!folded}
                aria-label={folded ? `지난 공고 ${count}건 보기` : '지난 공고 접기'}
                onClick={toggle}
                className="bg-hub-canvas text-hub-muted hover:text-hub-ink hover:bg-hub-filter-hover focus-visible:outline-ring pointer-events-auto sticky bottom-[calc(1rem+var(--hub-tab-bar))] flex h-8 cursor-pointer items-center gap-1 rounded-full pr-2.5 pl-3.5 text-[0.8125rem] font-semibold tabular-nums transition-[color,background-color,scale] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-96 motion-reduce:transition-none"
              >
                {folded ? `지난 공고 ${count}건` : '접기'}
                <ChevronDown
                  aria-hidden="true"
                  className={cn(
                    'size-4 transition-transform duration-500 ease-[cubic-bezier(0.4,0,0.1,1)] motion-reduce:transition-none',
                    !folded && 'rotate-180',
                  )}
                />
              </Button>
            </div>
          </>
        )}
      </td>
    </Week>
  );
}

/** 막대가 먼저 자리를 차지해 칸이 밀리지 않게 요일 열을 정해 둔다. */
function CalendarDayCell(props: DayProps) {
  return <Day {...props} style={{ gridColumn: props.day.date.getDay() + 1 }} />;
}

function CalendarCell({ className, children, ...props }: DayButtonProps) {
  const { day, modifiers } = props;
  const { days, today } = useContext(CellContext);
  const entry = days.get(day.isoDate);
  const opens = entry?.opens.length ?? 0;
  const closes = entry?.closes.length ?? 0;

  return (
    <DayButton
      {...props}
      aria-label={cellLabel(day.isoDate, entry)}
      aria-current={modifiers.today ? 'date' : undefined}
      className={cn(
        'hover:bg-hub-card-hover focus-visible:outline-ring flex min-h-18 w-full min-w-0 cursor-pointer flex-col items-center py-1 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 max-lg:rounded-xl lg:items-start lg:px-1 lg:pt-1.5',
        modifiers.selected && 'bg-hub-filter-blue-surface hover:bg-hub-filter-blue-surface',
        modifiers.outside && 'hover:text-hub-muted text-[#6b7684]',
        className,
      )}
    >
      <span
        className={cn(
          'relative grid size-7 shrink-0 place-items-center rounded-full text-[0.9375rem] font-semibold tabular-nums',
          modifiers.today && 'bg-primary text-white',
          !modifiers.outside && day.isoDate < today && 'text-hub-muted',
        )}
      >
        {children}
        {entry && entry.mine.length > 0 && (
          <Star
            aria-hidden="true"
            className="text-hub-accent absolute -top-0.5 -right-2 size-2.5 fill-current lg:hidden"
          />
        )}
      </span>
      <span className="grid text-[0.6875rem] leading-[1.35] font-semibold tabular-nums sm:text-xs lg:hidden">
        {opens > 0 && <span className="text-hub-filter-blue">시작 {opens}</span>}
        {closes > 0 && <span className="text-[#b8245a]">마감 {closes}</span>}
      </span>
    </DayButton>
  );
}
