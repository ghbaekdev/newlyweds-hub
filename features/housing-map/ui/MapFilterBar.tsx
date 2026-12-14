'use client';

import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { loginPath } from '@/shared/lib/auth/loginPath';
import { cn } from '@/shared/lib/cn';

import {
  areaLabel,
  areaValue,
  MapFilterSection,
  priceLabel,
  priceValue,
  shortRegion,
} from '../lib/mapFilterOptions';
import { MAP_CONDITIONS_ON } from '../lib/mapSearchParams';
import type { MapFilters } from '../lib/mapSearchParams';
import type { MapNotice } from '../model/types';
import MapFilterSheet from './MapFilterSheet';

type Props = {
  notices: MapNotice[];
  filters: MapFilters;
  onChange: (next: MapFilters) => void;
  signedIn: boolean;
  hasConditions: boolean;
  conditionsFailed: boolean;
  /** 모바일 머리줄처럼 한 줄로 두고 가로로 넘긴다. */
  scroll?: boolean;
  className?: string;
};

const chipClass =
  'focus-visible:outline-ring inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 [&_svg]:size-3.5';
const plainChipClass = 'bg-hub-filter-surface hover:bg-hub-filter-hover text-hub-ink';
const onChipClass =
  'bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover';

function chips(filters: MapFilters) {
  const area = areaValue(filters);
  return [
    {
      section: MapFilterSection.REGION,
      name: '지역',
      on: filters.regions.length > 0,
      label: !filters.regions.length
        ? '지역'
        : filters.regions.length === 1
          ? shortRegion(filters.regions[0])
          : `${shortRegion(filters.regions[0])} 외 ${filters.regions.length - 1}`,
    },
    {
      section: MapFilterSection.TENURE,
      name: '거래 유형',
      on: filters.tenures.length > 0,
      label: filters.tenures.length ? filters.tenures.join('·') : '거래 유형',
    },
    {
      section: MapFilterSection.STATUS,
      name: '접수 상태',
      on: filters.statuses.length > 0,
      label: filters.statuses.length ? filters.statuses.join('·') : '접수 상태',
    },
    {
      section: MapFilterSection.AREA,
      name: '전용면적',
      on: Boolean(area),
      label: area ? areaLabel(area) : '면적',
    },
    {
      section: MapFilterSection.PRICE,
      name: '분양가',
      on: Boolean(priceValue(filters)),
      label: priceValue(filters) ? `분양가 ${priceLabel(priceValue(filters))}` : '분양가',
    },
  ];
}

/** 지도 화면의 필터 칩. 칩을 누르면 모든 필터를 담은 창이 그 항목에서 열린다. */
export default function MapFilterBar({
  notices,
  filters,
  onChange,
  signedIn,
  hasConditions,
  conditionsFailed,
  scroll,
  className,
}: Props) {
  const [openAt, setOpenAt] = useState<MapFilterSection | null>(null);
  const items = chips(filters);
  const activeCount = items.filter(({ on }) => on).length;

  return (
    <div
      className={cn(
        'flex items-center gap-1.5',
        scroll ? '[scrollbar-width:none] flex-nowrap overflow-x-auto' : 'flex-wrap',
        className,
      )}
    >
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={activeCount ? `필터, ${activeCount}개 적용됨` : '필터'}
        onClick={() => setOpenAt(MapFilterSection.REGION)}
        className={cn(
          chipClass,
          'text-hub-ink hover:bg-hub-row-hover bg-white shadow-[inset_0_0_0_1px_var(--color-hub-line)]',
        )}
      >
        <SlidersHorizontal aria-hidden="true" />
        필터
        {activeCount > 0 && (
          <span
            aria-hidden="true"
            className="bg-hub-filter-blue grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[11px] text-white tabular-nums"
          >
            {activeCount}
          </span>
        )}
      </button>
      {items.map(({ section, name, on, label }) => (
        <button
          key={section}
          type="button"
          aria-haspopup="dialog"
          aria-label={on ? `${name}: ${label}` : undefined}
          onClick={() => setOpenAt(section)}
          className={cn(chipClass, on ? onChipClass : plainChipClass)}
        >
          <span className="max-w-56 truncate">{label}</span>
          <ChevronDown aria-hidden="true" className="shrink-0 opacity-60" />
        </button>
      ))}
      {conditionsFailed ? (
        <span className={cn(chipClass, plainChipClass, 'text-hub-muted cursor-default')}>
          내 조건을 불러오지 못했어요
        </span>
      ) : hasConditions ? (
        <button
          type="button"
          aria-pressed={filters.conditions}
          onClick={() => onChange({ ...filters, conditions: !filters.conditions })}
          className={cn(chipClass, filters.conditions ? onChipClass : plainChipClass)}
        >
          {filters.conditions && <Check aria-hidden="true" />}내 조건에 맞는 공고
        </button>
      ) : (
        <Link
          href={
            signedIn ? '/my-page/conditions' : loginPath(`/map?conditions=${MAP_CONDITIONS_ON}`)
          }
          className={cn(chipClass, plainChipClass)}
        >
          내 조건에 맞는 공고
        </Link>
      )}
      <MapFilterSheet
        notices={notices}
        filters={filters}
        openAt={openAt}
        onOpenChange={setOpenAt}
        onApply={onChange}
      />
    </div>
  );
}
