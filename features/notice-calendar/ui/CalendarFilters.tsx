import { Star } from 'lucide-react';
import Link from 'next/link';

import {
  conditionsEntryPath,
  ConditionsOrigin,
} from '@/features/household-profiles/lib/conditionsOrigin';
import { saleProvinces } from '@/features/sale-filters/lib/saleSearchParams';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { loginPath } from '@/shared/lib/auth/loginPath';
import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';
import FilterResetButton from '@/shared/ui/FilterResetButton';
import Select, { SelectItem } from '@/shared/ui/Select';

import { calendarHref, hasCalendarFilter, toCalendarSearch } from '../lib/calendarSearchParams';
import type { CalendarView } from '../lib/calendarSearchParams';

type Props = {
  view: CalendarView;
  today: string;
  signedIn: boolean;
  hasConditions: boolean;
  conditionsFailed: boolean;
  savedFailed: boolean;
  onChange: (next: CalendarView) => void;
  onReset: () => void;
};

const kinds = [
  { value: null, label: '전체' },
  { value: MyhomeKind.RENT, label: MyhomeKind.RENT },
  { value: MyhomeKind.SALE, label: MyhomeKind.SALE },
];

const toggleClass =
  'bg-hub-filter-surface focus-visible:outline-ring inline-flex min-h-11 items-center gap-1.5 rounded-[7px] px-2 text-base font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-3 sm:text-sm';
const activeToggleClass =
  'hover:bg-hub-filter-hover aria-pressed:bg-hub-filter-blue-surface aria-pressed:text-hub-filter-blue aria-pressed:hover:bg-hub-filter-blue-hover cursor-pointer';

export default function CalendarFilters({
  view,
  today,
  signedIn,
  hasConditions,
  conditionsFailed,
  savedFailed,
  onChange,
  onReset,
}: Props) {
  const savedLabel = (
    <>
      <Star aria-hidden="true" className="size-3.5 fill-current" />
      관심 공고만
    </>
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      <div
        role="group"
        aria-label="종류"
        className="bg-hub-filter-surface flex rounded-lg p-[0.1875rem]"
      >
        {kinds.map(({ value, label }) => (
          <Button
            key={label}
            type="button"
            aria-pressed={view.kind === value}
            onClick={() => onChange({ ...view, kind: value })}
            className="text-hub-muted hover:text-hub-ink aria-pressed:text-hub-ink min-h-9.5 cursor-pointer rounded-md px-3 text-base font-semibold aria-pressed:bg-white aria-pressed:shadow-xs sm:px-3.5 sm:text-sm"
          >
            {label}
          </Button>
        ))}
      </div>
      <Select
        aria-label="지역"
        appearance="filter"
        highlighted={view.region !== null}
        value={view.region ?? ''}
        onValueChange={(region) => onChange({ ...view, region: region || null })}
      >
        <SelectItem value="">지역</SelectItem>
        {saleProvinces.map((province) => (
          <SelectItem key={province} value={province}>
            {province}
          </SelectItem>
        ))}
      </Select>
      <span aria-hidden="true" className="bg-hub-line mx-1 hidden h-5 w-px sm:block" />
      {signedIn ? (
        <Button
          type="button"
          aria-pressed={view.saved}
          disabled={savedFailed}
          onClick={() => onChange({ ...view, saved: !view.saved })}
          className={cn(
            toggleClass,
            savedFailed ? 'text-hub-muted cursor-not-allowed' : activeToggleClass,
          )}
        >
          {savedLabel}
        </Button>
      ) : (
        <Link
          href={loginPath(calendarHref({ ...view, saved: true }, today))}
          prefetch={false}
          className={cn(toggleClass, activeToggleClass)}
        >
          {savedLabel}
        </Link>
      )}
      {conditionsFailed ? (
        <span className={cn(toggleClass, 'text-hub-muted')}>내 조건을 불러오지 못했어요</span>
      ) : hasConditions ? (
        <Button
          type="button"
          aria-pressed={view.conditions}
          onClick={() => onChange({ ...view, conditions: !view.conditions })}
          className={cn(toggleClass, activeToggleClass)}
        >
          내 조건에 맞는 공고만
        </Button>
      ) : (
        <Link
          href={conditionsEntryPath(ConditionsOrigin.CALENDAR, toCalendarSearch(view, today))}
          prefetch={false}
          className={cn(toggleClass, activeToggleClass)}
        >
          내 조건에 맞는 공고만
        </Link>
      )}
      {hasCalendarFilter(view) && <FilterResetButton onClick={onReset} />}
    </div>
  );
}
