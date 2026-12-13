'use client';

import { Check, ChevronDown } from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu } from 'radix-ui';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { loginPath } from '@/shared/lib/auth/loginPath';
import { cn } from '@/shared/lib/cn';
import Select, { SelectItem } from '@/shared/ui/Select';

import { formatKrw } from '../lib/describeMapNotice';
import { MAP_CONDITIONS_ON } from '../lib/mapSearchParams';
import type { MapFilters } from '../lib/mapSearchParams';
import { MapNoticeStatus } from '../model/types';
import type { MapNotice } from '../model/types';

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

const AREA_PRESETS = [
  { value: '-40', label: '40㎡ 이하' },
  { value: '40-60', label: '40~60㎡' },
  { value: '60-85', label: '60~85㎡' },
  { value: '85-', label: '85㎡ 이상' },
];
const DEPOSIT_PRESETS = [50_000_000, 100_000_000, 200_000_000, 300_000_000];
const RENT_PRESETS = [200_000, 400_000, 600_000];

const chipClass =
  'min-h-11 shrink-0 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap sm:px-3.5 [&_svg]:size-3';
const plainChipClass = 'bg-hub-filter-surface hover:bg-hub-filter-hover text-hub-ink';
const onChipClass =
  'bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover';

/** '서울특별시|서초구' → '서울 서초구' */
function shortRegion(value: string) {
  const [province, district] = value.split('|');
  const short = province
    .replace(/(특별자치시|특별자치도|특별시|광역시)$/, '')
    .replace(/^(.{2})도$/, '$1');
  return district ? `${short} ${district}` : short;
}

const areaValue = ({ areaMin, areaMax }: MapFilters) =>
  areaMin === null && areaMax === null ? '' : `${areaMin ?? ''}-${areaMax ?? ''}`;

function areaLabel(value: string) {
  const preset = AREA_PRESETS.find((option) => option.value === value);
  if (preset) return preset.label;
  const [min, max] = value.split('-');
  return `${min || 0}~${max || ''}㎡`;
}

/** 칩에는 짧게, 화면 읽기 도구에는 '이하'까지 읽힌다. */
function costLabel({ depositMax, rentMax }: MapFilters, suffix = '') {
  const parts = [
    depositMax !== null && `보증금 ${formatKrw(depositMax)}${suffix}`,
    rentMax !== null && `월 ${formatKrw(rentMax)}${suffix}`,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : '보증금·월세';
}

/** 지도 화면의 필터 칩. 켜진 칩은 파란 바탕이다. */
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
  const regions = [
    ...new Set(
      notices.flatMap((notice) => notice.regions.flatMap((value) => [value.split('|')[0], value])),
    ),
  ].sort((a, b) => a.localeCompare(b, 'ko'));
  const region = filters.regions.length === 1 ? filters.regions[0] : '';
  const area = areaValue(filters);
  const areaChoices =
    !area || AREA_PRESETS.some(({ value }) => value === area)
      ? AREA_PRESETS
      : [{ value: area, label: areaLabel(area) }, ...AREA_PRESETS];
  const costOn = filters.depositMax !== null || filters.rentMax !== null;

  function update(values: Partial<MapFilters>) {
    onChange({ ...filters, ...values });
  }

  function changeArea(value: string) {
    if (!value) {
      update({ areaMin: null, areaMax: null });
      return;
    }
    const [min, max] = value.split('-');
    update({ areaMin: min ? Number(min) : null, areaMax: max ? Number(max) : null });
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1.5',
        scroll ? '[scrollbar-width:none] flex-nowrap overflow-x-auto' : 'flex-wrap',
        className,
      )}
    >
      <Select
        aria-label="지역"
        appearance="filter"
        className={chipClass}
        highlighted={filters.regions.length > 0}
        value={region}
        triggerLabel={
          filters.regions.length > 1
            ? `${shortRegion(filters.regions[0])} 외 ${filters.regions.length - 1}`
            : undefined
        }
        onValueChange={(value) => update({ regions: value ? [value] : [] })}
      >
        <SelectItem value="">지역</SelectItem>
        {(region && !regions.includes(region) ? [region, ...regions] : regions).map((value) => (
          <SelectItem key={value} value={value}>
            {shortRegion(value)}
          </SelectItem>
        ))}
      </Select>
      <Select
        aria-label="임대·분양"
        appearance="filter"
        className={chipClass}
        highlighted={filters.kinds.length > 0}
        value={filters.kinds.length === 1 ? filters.kinds[0] : ''}
        onValueChange={(value) => update({ kinds: value ? [value as MyhomeKind] : [] })}
      >
        <SelectItem value="">임대·분양</SelectItem>
        <SelectItem value={MyhomeKind.RENT}>임대</SelectItem>
        <SelectItem value={MyhomeKind.SALE}>분양</SelectItem>
      </Select>
      <Select
        aria-label="접수 상태"
        appearance="filter"
        className={chipClass}
        highlighted={filters.statuses.length > 0}
        value={filters.statuses.length === 1 ? filters.statuses[0] : ''}
        onValueChange={(value) => update({ statuses: value ? [value as MapNoticeStatus] : [] })}
      >
        <SelectItem value="">접수 상태</SelectItem>
        <SelectItem value={MapNoticeStatus.OPEN}>{MapNoticeStatus.OPEN}</SelectItem>
        <SelectItem value={MapNoticeStatus.UPCOMING}>{MapNoticeStatus.UPCOMING}</SelectItem>
        <SelectItem value={MapNoticeStatus.CLOSED}>{MapNoticeStatus.CLOSED}</SelectItem>
      </Select>
      <Select
        aria-label="전용면적"
        appearance="filter"
        className={chipClass}
        highlighted={Boolean(area)}
        value={area}
        onValueChange={changeArea}
      >
        <SelectItem value="">면적</SelectItem>
        {areaChoices.map(({ value, label }) => (
          <SelectItem key={value} value={value}>
            {label}
          </SelectItem>
        ))}
      </Select>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger
          aria-label={`보증금·월세${costOn ? `: ${costLabel(filters, ' 이하')}` : ''}`}
          className={cn(
            chipClass,
            'focus-visible:outline-ring inline-flex cursor-pointer items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2',
            costOn ? onChipClass : plainChipClass,
          )}
        >
          <span className="max-w-56 truncate">{costLabel(filters)}</span>
          <ChevronDown aria-hidden="true" className="shrink-0 opacity-60" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="start"
            sideOffset={4}
            className="border-hub-line text-hub-ink z-50 grid min-w-48 gap-1 rounded-md border bg-white p-1 shadow-[0_4px_16px_rgb(25_31_40/0.12)]"
          >
            <CostGroup
              label="보증금"
              value={filters.depositMax}
              presets={DEPOSIT_PRESETS}
              onChange={(depositMax) => update({ depositMax })}
            />
            <DropdownMenu.Separator className="bg-hub-line mx-1 h-px" />
            <CostGroup
              label="월세"
              value={filters.rentMax}
              presets={RENT_PRESETS}
              onChange={(rentMax) => update({ rentMax })}
            />
            <p className="text-hub-muted px-2 pt-1 pb-1.5 text-xs">임대 공고에만 적용돼요.</p>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {conditionsFailed ? (
        <span className={cn(chipClass, plainChipClass, 'text-hub-muted inline-flex items-center')}>
          내 조건을 불러오지 못했어요
        </span>
      ) : hasConditions ? (
        <button
          type="button"
          aria-pressed={filters.conditions}
          onClick={() => update({ conditions: !filters.conditions })}
          className={cn(
            chipClass,
            'focus-visible:outline-ring inline-flex cursor-pointer items-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2',
            filters.conditions ? onChipClass : plainChipClass,
          )}
        >
          {filters.conditions && <Check aria-hidden="true" />}내 조건에 맞는 공고
        </button>
      ) : (
        <Link
          href={
            signedIn ? '/my-page/conditions' : loginPath(`/map?conditions=${MAP_CONDITIONS_ON}`)
          }
          className={cn(
            chipClass,
            plainChipClass,
            'focus-visible:outline-ring inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-2',
          )}
        >
          내 조건에 맞는 공고
        </Link>
      )}
    </div>
  );
}

type CostGroupProps = {
  label: string;
  value: number | null;
  presets: number[];
  onChange: (value: number | null) => void;
};

function CostGroup({ label, value, presets, onChange }: CostGroupProps) {
  const choices = value === null || presets.includes(value) ? presets : [value, ...presets];
  return (
    <DropdownMenu.RadioGroup
      value={value === null ? '' : String(value)}
      onValueChange={(next) => onChange(next ? Number(next) : null)}
    >
      <DropdownMenu.Label className="text-hub-muted px-2 pt-1.5 pb-1 text-xs font-semibold">
        {label}
      </DropdownMenu.Label>
      {[null, ...choices].map((choice) => (
        <DropdownMenu.RadioItem
          key={choice ?? 'all'}
          value={choice === null ? '' : String(choice)}
          // 두 값을 이어서 고를 수 있게 메뉴를 닫지 않는다.
          onSelect={(event) => event.preventDefault()}
          className="data-[highlighted]:bg-hub-soft data-[state=checked]:text-hub-accent relative flex min-h-11 cursor-default items-center rounded-md py-1.5 pr-8 pl-2 text-sm outline-hidden select-none"
        >
          {choice === null ? '전체' : `${formatKrw(choice)} 이하`}
          <DropdownMenu.ItemIndicator className="absolute top-1/2 right-2 -translate-y-1/2">
            <Check aria-hidden="true" className="size-4" />
          </DropdownMenu.ItemIndicator>
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
  );
}
