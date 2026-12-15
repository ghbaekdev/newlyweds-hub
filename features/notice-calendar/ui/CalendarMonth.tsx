import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { createContext, useContext } from 'react';
import { DayButton, DayPicker, Week } from 'react-day-picker';
import type { DayButtonProps, WeekProps } from 'react-day-picker';
import { ko } from 'react-day-picker/locale/ko';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';

import type { CalendarDay } from '../lib/calendarDays';
import { cellEntries, CellMark } from '../lib/calendarDaySections';
import { cellLabel, monthLabel } from '../lib/calendarDayText';
import { shiftMonth } from '../lib/calendarSearchParams';
import { toDateText, toLocalDate } from '../lib/localDate';

type Props = {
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
  'text-hub-muted enabled:hover:bg-hub-filter-surface grid size-11 cursor-pointer place-items-center rounded-md disabled:cursor-not-allowed disabled:opacity-35';

const toMonthDate = (month: string) => toLocalDate(`${month}-01`);

// DayPicker에 넘기는 컴포넌트는 매번 새로 만들면 칸이 다시 붙어 초점을 잃는다. 밖에 두고 내용은 context로 받는다.
const CellContext = createContext<{ days: Map<string, CalendarDay>; today: string }>({
  days: new Map(),
  today: '',
});
const components = { DayButton: CalendarCell, Week: CalendarWeek };

/** 한 달 격자. 방향키 이동과 선택은 DayPicker가 맡고 칸 내용만 바꿔 그린다. */
export default function CalendarMonth({
  days,
  month,
  date,
  range,
  today,
  savedVisible,
  onMonthChange,
  onDateChange,
}: Props) {
  return (
    <section aria-label="월간 달력" className="min-w-0">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4">
        <div className="flex items-center">
          <h2 className="mr-1 min-w-30 text-xl font-bold tracking-[-0.02em] tabular-nums">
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
            className="text-hub-muted hover:bg-hub-filter-surface min-h-11 cursor-pointer rounded-md px-2.5 text-sm font-semibold"
          >
            오늘
          </Button>
        </div>
        <p className="text-hub-muted hidden items-center gap-3.5 text-[0.8125rem] sm:flex">
          {savedVisible && (
            <span className="inline-flex items-center gap-1">
              <Star aria-hidden="true" className="text-hub-accent size-3 fill-current" />내 관심
              공고 일정
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <MarkDot mark={CellMark.CLOSES} />
            접수 마감
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MarkDot mark={CellMark.OPENS} />
            접수 시작
          </span>
        </p>
      </div>
      <CellContext value={{ days, today }}>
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
            month_grid: 'border-hub-line block overflow-hidden rounded-lg border [&>thead]:block',
            weekdays: 'bg-hub-filter-surface grid grid-cols-7',
            weekday:
              'text-hub-muted py-1 text-center text-[0.8125rem] font-semibold sm:px-2 sm:py-1.5 sm:text-left',
            weeks: 'block',
            week: 'border-hub-line grid grid-cols-7 border-t',
            day: 'border-hub-line flex min-w-0 border-l first:border-l-0',
          }}
        />
      </CellContext>
      <p className="text-hub-muted mt-2 text-[0.8125rem] sm:hidden">
        {savedVisible
          ? '숫자는 그날 접수 시작·마감 공고 수, 별은 내 관심 공고 일정이에요.'
          : '숫자는 그날 접수 시작·마감 공고 수예요.'}
      </p>
    </section>
  );
}

/** 채운 점은 접수 마감, 빈 점은 접수 시작 */
function MarkDot({ mark }: { mark: CellMark }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'size-1.5 shrink-0 rounded-full border border-current',
        mark === CellMark.CLOSES && 'bg-current',
      )}
    />
  );
}

/** 줄을 grid로 그리면 표의 줄 역할이 사라질 수 있어 역할을 직접 적는다. */
function CalendarWeek(props: WeekProps) {
  return <Week role="row" {...props} />;
}

function CalendarCell({ className, children, ...props }: DayButtonProps) {
  const { day, modifiers } = props;
  const { days, today } = useContext(CellContext);
  const entry = days.get(day.isoDate);
  const opens = entry?.opens.length ?? 0;
  const closes = entry?.closes.length ?? 0;
  const mine = entry?.mine ?? [];
  const { shown, more } = cellEntries(entry);

  return (
    <DayButton
      {...props}
      aria-label={cellLabel(day.isoDate, entry)}
      aria-current={modifiers.today ? 'date' : undefined}
      className={cn(
        'hover:bg-hub-row-hover focus-visible:outline-ring flex min-h-14 w-full min-w-0 cursor-pointer flex-col items-center gap-0.5 py-1 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 sm:min-h-33 sm:items-stretch sm:px-1 sm:pt-1.5 sm:pb-2',
        modifiers.selected && 'bg-hub-filter-blue-surface hover:bg-hub-filter-blue-surface',
        modifiers.outside && 'hover:text-hub-muted text-[#6b7684]',
        className,
      )}
    >
      <span
        className={cn(
          'grid size-7 shrink-0 place-items-center rounded-full text-[0.9375rem] font-semibold tabular-nums',
          modifiers.today && 'bg-hub-accent text-white',
          !modifiers.outside && day.isoDate < today && 'text-hub-muted',
        )}
      >
        {children}
      </span>
      {shown.map(({ key, mark, label, title }) => (
        <span
          key={key}
          className={cn(
            'hidden min-w-0 items-center gap-1 rounded-[5px] px-1 py-0.5 text-xs sm:flex',
            mark === CellMark.SAVED && 'text-hub-accent bg-hub-filter-blue-hover',
            mark === CellMark.SAVED && modifiers.selected && 'bg-white',
          )}
        >
          {mark === CellMark.SAVED ? (
            <Star aria-hidden="true" className="size-2.5 shrink-0 fill-current" />
          ) : (
            <MarkDot mark={mark} />
          )}
          <span className="truncate font-medium">
            {label && <b className="font-bold">{label} </b>}
            {title}
          </span>
        </span>
      ))}
      {more > 0 && (
        <span
          className={cn(
            'hidden px-1 text-xs font-semibold tabular-nums sm:block',
            !modifiers.outside && 'text-hub-muted',
          )}
        >
          +{more}건
        </span>
      )}
      {(opens + closes > 0 || mine.length > 0) && (
        <span
          className={cn(
            'inline-flex items-center gap-0.5 text-xs tabular-nums sm:hidden',
            !modifiers.outside && 'text-hub-muted',
          )}
        >
          {mine.length > 0 && (
            <Star aria-hidden="true" className="text-hub-accent size-2.5 fill-current" />
          )}
          {opens + closes > 0 && opens + closes}
        </span>
      )}
    </DayButton>
  );
}
