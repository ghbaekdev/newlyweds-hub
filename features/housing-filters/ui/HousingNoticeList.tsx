'use client';

import { CalendarDays } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import { ApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import {
  type MyhomeNoticeSummary,
  NoticeEligibility,
} from '@/entities/housing-notices/model/myhomeNoticeDetails';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';
import Checkbox from '@/shared/ui/Checkbox';
import FilterPanel from '@/shared/ui/FilterPanel';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

import { filterHousingNotices, HousingFilter } from '../lib/personalizeNotices';
import NoticeLinkIndicator from './NoticeLinkIndicator';

const kindLabels = {
  [MyhomeKind.RENT]: '공공임대',
  [MyhomeKind.SALE]: '공공분양',
} as const;

const scheduleLabels = {
  [HousingFilter.ACTIVE]: '접수 중·예정 및 일정 미확인',
  ...Object.fromEntries(Object.values(ApplicationStatus).map((status) => [status, status])),
};

const eligibilityLabels = {
  [HousingFilter.POSSIBLE]: '검토 가능한 공고',
  [NoticeEligibility.MET]: '입력한 조건 충족',
  [NoticeEligibility.REVIEW]: '추가 확인 필요',
  [NoticeEligibility.UNREVIEWED]: '자격 판정 준비 중',
  [NoticeEligibility.UNMET]: '입력한 조건 미충족',
} as const;

type Props = {
  personalized?: MyhomeNoticeSummary[];
  savedSlugs?: string[];
  signedIn?: boolean;
  notices: MyhomeNoticeSummary[];
  desiredRegions: string[];
  hasHouseholdConditions: boolean;
};

export default function HousingNoticeList({
  notices,
  savedSlugs,
  signedIn,
  personalized,
  desiredRegions,
  hasHouseholdConditions,
}: Props) {
  const defaults = {
    query: '',
    kind: HousingFilter.ALL,
    supplier: HousingFilter.ALL,
    supplyType: HousingFilter.ALL,
    applicationStatus:
      personalized || hasHouseholdConditions ? HousingFilter.ACTIVE : HousingFilter.ALL,
    eligibility: hasHouseholdConditions ? HousingFilter.POSSIBLE : HousingFilter.ALL,
  };
  const [filters, setFilters] = useState<Record<keyof typeof defaults, string>>(defaults);
  const [useDesiredRegions, setUseDesiredRegions] = useState(desiredRegions.length > 0);
  const visible = filterHousingNotices(
    useDesiredRegions && personalized ? personalized : notices,
    filters,
  );
  const hasFilters = useDesiredRegions || Object.values(filters).some((value) => value.trim());

  const supplyTypes = [
    ...new Set(notices.flatMap((notice) => (notice.supplyType ? [notice.supplyType] : []))),
  ].sort((a, b) => a.localeCompare(b, 'ko'));
  const suppliers = [
    ...new Set(notices.flatMap((notice) => (notice.supplier ? [notice.supplier] : []))),
  ].sort((a, b) => a.localeCompare(b, 'ko'));
  const fields = [
    { key: 'kind', label: '공급 구분', options: Object.entries(kindLabels) },
    {
      key: 'supplyType',
      label: '세부 공급 유형',
      options: supplyTypes.map((value) => [value, value]),
    },
    { key: 'supplier', label: '공급기관', options: suppliers.map((value) => [value, value]) },
    { key: 'applicationStatus', label: '접수 상태', options: Object.entries(scheduleLabels) },
    {
      key: 'eligibility',
      label: '가구 조건 판정',
      options: hasHouseholdConditions ? Object.entries(eligibilityLabels) : [],
    },
  ] as const;

  return (
    <div className="hub-catalog">
      <FilterPanel hasConditions={hasFilters}>
        <div className="grid gap-3 text-sm">
          {desiredRegions.length > 0 && (
            <div className="bg-hub-soft grid gap-1.5 rounded-md px-3 py-2.5">
              <Label className="flex cursor-pointer items-center gap-2 font-semibold">
                <Checkbox
                  checked={useDesiredRegions}
                  onCheckedChange={(checked) => setUseDesiredRegions(checked === true)}
                  aria-describedby="saved-housing-regions"
                />
                저장한 희망 지역 적용
              </Label>
              <p id="saved-housing-regions" className="text-hub-muted pl-6 text-xs leading-relaxed">
                {desiredRegions.map((region) => region.replace('|', ' ')).join(', ')}
              </p>
            </div>
          )}
          <Label className="text-hub-muted grid gap-1 font-semibold">
            공고명 또는 지역
            <Input
              type="search"
              value={filters.query}
              onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            />
          </Label>
          {fields.map(
            ({ key, label, options }) =>
              options.length > 0 && (
                <Label key={key} className="text-hub-muted grid gap-1 font-semibold">
                  {label}
                  <Select
                    aria-label={label}
                    value={filters[key]}
                    onValueChange={(value) => setFilters({ ...filters, [key]: value })}
                  >
                    <SelectItem value={HousingFilter.ALL}>전체</SelectItem>
                    {options.map(([value, text]) => (
                      <SelectItem key={value} value={value}>
                        {text}
                      </SelectItem>
                    ))}
                  </Select>
                </Label>
              ),
          )}
          <Button
            type="button"
            onClick={() => {
              setFilters(defaults);
              setUseDesiredRegions(desiredRegions.length > 0);
            }}
            variant="reset"
          >
            기본 조건으로
          </Button>
        </div>
      </FilterPanel>
      <section aria-labelledby="notices-heading">
        <h2 id="notices-heading" className="mb-2 text-lg font-bold">
          공고 목록{' '}
          <span className="text-hub-muted text-sm font-medium" aria-live="polite">
            {visible.length}건
          </span>
        </h2>
        {visible.length === 0 && (
          <p className="text-hub-muted border-hub-line border-t p-4 text-sm">
            조건에 맞는 공고가 없습니다.
          </p>
        )}
        <ul className="divide-hub-line border-hub-line divide-y border-y empty:hidden">
          {visible.map((notice) => {
            const periods = notice.applicationPeriods;
            const catalog = notice.catalogPeriod;
            return (
              <li
                key={notice.slug}
                className={cn(
                  'hover:has-[>a:hover]:bg-hub-row-hover has-[>a:focus-visible]:bg-hub-row-hover',
                  savedSlugs && 'grid grid-cols-[minmax(0,1fr)_auto] items-center pr-2',
                )}
              >
                <Link
                  href={`/housing/${notice.slug}`}
                  prefetch={false}
                  className="group flex min-w-0 items-start justify-between gap-3 px-3 py-4 sm:px-4"
                >
                  <div className="grid min-w-0 gap-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="bg-hub-soft text-hub-accent rounded-md px-2 py-1">
                        {notice.supplier || kindLabels[notice.kind]}
                      </span>
                      {notice.cancelled ? (
                        <span className="text-hub-muted">취소된 공고</span>
                      ) : (
                        notice.applicationStatus && (
                          <span
                            className={cn(
                              'rounded-md px-2 py-1',
                              notice.applicationStatus === ApplicationStatus.OPEN
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'text-hub-muted',
                            )}
                          >
                            {notice.applicationStatus}
                          </span>
                        )
                      )}
                    </div>
                    <h3 className="text-lg leading-snug font-bold tracking-tight group-hover:underline">
                      {notice.title}
                    </h3>
                    <p className="text-hub-muted text-sm">
                      {[
                        notice.matchedLocation || notice.location,
                        notice.supplier && kindLabels[notice.kind],
                        notice.supplyType,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <div className="text-hub-ink flex items-start gap-1.5 text-sm">
                      <CalendarDays size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                      <span>
                        {periods?.length
                          ? periods.map((period) => (
                              <span className="block" key={period.group}>
                                {period.group} {period.opensOn} {period.opensAt} ~ {period.closesOn}{' '}
                                {period.closesAt}
                              </span>
                            ))
                          : catalog?.startsOn || catalog?.endsOn
                            ? `${catalog.startsOn ?? '시작일 미정'} ~ ${catalog.endsOn ?? '마감일 미정'}`
                            : '접수 일정 미제공'}
                      </span>
                    </div>
                    {notice.eligibilityLabel &&
                      notice.eligibilityLabel !== notice.applicationStatus && (
                        <p className="text-hub-muted text-sm">{notice.eligibilityLabel}</p>
                      )}
                    {notice.reviewNote && (
                      <p className="text-sm font-medium text-[#80511c]">{notice.reviewNote}</p>
                    )}
                  </div>
                  <NoticeLinkIndicator />
                </Link>
                {savedSlugs && (
                  <div className="pl-1">
                    <SaveNoticeButton
                      slug={notice.slug}
                      compact
                      saved={savedSlugs.includes(notice.slug)}
                      signedIn={Boolean(signedIn)}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
