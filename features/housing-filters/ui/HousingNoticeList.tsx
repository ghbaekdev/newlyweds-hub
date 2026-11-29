'use client';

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
    {
      key: 'supplier',
      label: '공급기관',
      options: suppliers.map((value) => [value, value]),
    },
    {
      key: 'applicationStatus',
      label: '접수 상태',
      options: Object.entries(scheduleLabels),
    },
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
        {visible.length > 0 && (
          <div
            aria-hidden="true"
            className={`bg-hub-soft text-hub-accent hidden grid-cols-[minmax(0,1fr)_minmax(0,0.55fr)_minmax(0,0.75fr)_1rem] gap-3 py-2 pl-4 text-sm font-semibold lg:grid ${savedSlugs ? 'pr-17' : 'pr-4'}`}
          >
            <span>공고명</span>
            <span>지역</span>
            <span>접수 기간</span>
            {savedSlugs && <span className="sr-only">관심 공고</span>}
          </div>
        )}
        {visible.length === 0 && (
          <p className="text-hub-muted bg-white p-4 text-sm">조건에 맞는 공고가 없습니다.</p>
        )}
        <ul className="divide-hub-line divide-y bg-white">
          {visible.map((notice) => {
            const periods = notice.applicationPeriods;
            const catalog = notice.catalogPeriod;
            return (
              <li
                key={notice.slug}
                className={cn(
                  'hover:has-[>a:hover]:bg-hub-row-hover has-[>a:focus-visible]:bg-hub-row-hover',
                  savedSlugs && 'grid grid-cols-[minmax(0,1fr)_auto] items-center pr-3',
                )}
              >
                <Link
                  href={`/housing/${notice.slug}`}
                  prefetch={false}
                  className="group grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_1rem] items-center gap-x-3 gap-y-1 px-4 py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.55fr)_minmax(0,0.75fr)_1rem]"
                >
                  <div className="col-span-2 min-w-0 lg:col-span-1">
                    <p className="text-hub-accent text-sm font-semibold">
                      {[kindLabels[notice.kind], notice.supplyType, notice.supplier]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    <h3 className="leading-snug font-bold tracking-tight group-hover:underline">
                      {notice.title}
                    </h3>
                    {notice.applicationStatus && !notice.cancelled && (
                      <p className="text-hub-muted text-sm">{notice.applicationStatus}</p>
                    )}
                    {notice.eligibilityLabel &&
                      notice.eligibilityLabel !== notice.applicationStatus && (
                        <p className="text-hub-muted text-sm">{notice.eligibilityLabel}</p>
                      )}
                    {notice.statusLabel && (
                      <p className="text-hub-muted mt-1 text-sm">{notice.statusLabel}</p>
                    )}
                    {notice.reviewNote && (
                      <p className="mt-1 text-sm font-medium text-[#80511c]">{notice.reviewNote}</p>
                    )}
                  </div>
                  <span className="text-hub-muted col-start-1 row-start-2 text-sm lg:col-start-2 lg:row-start-1">
                    {notice.matchedLocation || notice.location}
                  </span>
                  <span className="text-hub-muted col-start-2 row-start-2 text-sm lg:col-start-3 lg:row-start-1">
                    {periods?.length
                      ? periods.map((period) => (
                          <span className="block" key={period.group}>
                            {period.group} {period.opensOn} {period.opensAt} ~ {period.closesOn}{' '}
                            {period.closesAt}
                          </span>
                        ))
                      : catalog?.startsOn || catalog?.endsOn
                        ? `공고 일정 ${catalog.startsOn ?? '미정'} ~ ${catalog.endsOn ?? '미정'}`
                        : '접수 일정 미제공'}
                  </span>
                  <span
                    aria-hidden="true"
                    className="text-hub-accent col-start-3 row-start-1 lg:col-start-4"
                  >
                    →
                  </span>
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
