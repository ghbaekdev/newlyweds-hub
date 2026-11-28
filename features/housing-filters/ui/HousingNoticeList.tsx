'use client';

import Link from 'next/link';
import { useState } from 'react';

import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import { ApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';
import FilterPanel from '@/shared/ui/FilterPanel';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

const ALL = '전체';

const labels = {
  [ALL]: '전체',
  [MyhomeKind.RENT]: '공공임대',
  [MyhomeKind.SALE]: '공공분양',
} as const;
type Filter = keyof typeof labels;
type Props = {
  personalized?: MyhomeNoticeSummary[];
  savedSlugs?: string[];
  signedIn?: boolean;
  notices: MyhomeNoticeSummary[];
};

export default function HousingNoticeList({ notices, savedSlugs, signedIn, personalized }: Props) {
  const [filter, setFilter] = useState<Filter>(ALL);
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<'personalized' | 'closed' | 'unmet' | 'all'>('personalized');
  const source =
    personalized && mode !== 'all'
      ? personalized.filter((notice) => {
          if (mode === 'closed') return notice.applicationStatus === ApplicationStatus.CLOSED;
          if (mode === 'unmet') return Boolean(notice.eligibilityUnmet);
          return notice.applicationStatus !== ApplicationStatus.CLOSED && !notice.eligibilityUnmet;
        })
      : notices;
  const term = query.trim().toLocaleLowerCase();
  const visible = source.filter(
    (notice) =>
      (filter === ALL || notice.kind === filter) &&
      `${notice.title} ${notice.location}`.toLocaleLowerCase().includes(term),
  );

  return (
    <div className="hub-catalog">
      <FilterPanel hasConditions={Boolean(term || filter !== ALL)}>
        <div className="grid gap-3 text-sm">
          {personalized && (
            <Label className="grid gap-1">
              탐색 범위
              <select
                className="border-hub-line rounded border p-2"
                value={mode}
                onChange={(event) => setMode(event.target.value as typeof mode)}
              >
                <option value="personalized">희망 지역</option>
                <option value="closed">희망 지역 접수 종료</option>
                <option value="unmet">희망 지역 자격 미충족</option>
                <option value="all">전체 공고</option>
              </select>
            </Label>
          )}
          <Label className="text-hub-muted grid gap-1 font-semibold">
            공고명 또는 지역
            <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
          </Label>
          <Label className="text-hub-muted grid gap-1 font-semibold">
            공급 유형
            <Select
              aria-label="공급 유형"
              value={filter}
              onValueChange={(value) => setFilter(value as Filter)}
            >
              {(Object.keys(labels) as Filter[]).map((kind) => (
                <SelectItem key={kind} value={kind}>
                  {labels[kind]}
                </SelectItem>
              ))}
            </Select>
          </Label>
          <Button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter(ALL);
              setMode('personalized');
            }}
            variant="reset"
          >
            조건 초기화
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
                    <p className="text-hub-accent text-sm font-semibold">{labels[notice.kind]}</p>
                    <h3 className="leading-snug font-bold tracking-tight group-hover:underline">
                      {notice.title}
                    </h3>
                    {notice.applicationStatus && (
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
