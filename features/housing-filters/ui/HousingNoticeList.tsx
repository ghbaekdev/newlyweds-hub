'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import { formatHousingLocations } from '@/entities/housing-notices/lib/formatHousingLocations';
import { HousingTarget } from '@/entities/housing-notices/model/housingDetail';
import { AssessmentStatus } from '@/entities/housing-notices/model/housingNotice';
import type { HousingNoticeSummary } from '@/entities/housing-notices/model/housingNotice';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { cn } from '@/shared/lib/cn';
import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import FilterResetButton from '@/shared/ui/FilterResetButton';
import SearchForm from '@/shared/ui/SearchForm';
import Select, { SelectItem } from '@/shared/ui/Select';

import { filterHousingNotices } from '../lib/filterHousingNotices';
import {
  CONDITIONS_ON,
  housingConditionPath,
  housingSearchParams,
  HousingSort,
  housingStatuses,
  rentalTenures,
} from '../lib/housingSearchParams';
import type { HousingViewKey } from '../lib/housingSearchParams';

type Props = {
  notices: HousingNoticeSummary[];
  signedIn: boolean;
  /** 저장한 조건으로 판정한 결과가 공고에 붙어 있는지 */
  hasConditions: boolean;
  conditionsFailed: boolean;
  /** 관심 공고를 불러오지 못했으면 undefined */
  savedSlugs?: string[];
};

const koreanDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });
const formatDate = (value: number) => koreanDate.format(value).replaceAll('-', '. ');
const formatRegion = (value: string) => value.replace('|', ' ');

export default function HousingNoticeList({
  notices,
  signedIn,
  hasConditions,
  conditionsFailed,
  savedSlugs,
}: Props) {
  const router = useRouter();
  const view = housingSearchParams(useSearchParams());
  const [showIneligible, setShowIneligible] = useState(false);
  const useMyConditions = hasConditions && view.get('conditions') === CONDITIONS_ON;

  function replaceView(next: URLSearchParams) {
    router.replace(next.size ? `/housing?${next}` : '/housing', { scroll: false });
  }

  function changeView(key: HousingViewKey, value: string) {
    const next = new URLSearchParams(view);
    if (value) next.set(key, value);
    else next.delete(key);
    replaceView(next);
  }

  function resetFilters() {
    const next = new URLSearchParams(view);
    for (const { key } of fields) next.delete(key);
    next.delete('q');
    replaceView(next);
  }

  const regions = [
    ...new Set(
      notices.flatMap((notice) => notice.regions.flatMap((value) => [value.split('|')[0], value])),
    ),
  ].sort((a, b) => a.localeCompare(b, 'ko'));
  const targets = Object.values(HousingTarget).filter((target) =>
    notices.some(({ targetGroups }) => targetGroups.includes(target)),
  );
  const fields: { key: HousingViewKey; label: string; options: string[] }[] = [
    { key: 'region', label: '지역', options: regions },
    { key: 'tenure', label: '거래 형태', options: rentalTenures },
    { key: 'target', label: '대상', options: targets },
    { key: 'status', label: '접수 상태', options: housingStatuses },
  ];

  const filters = {
    query: view.get('q') ?? '',
    region: view.get('region') ?? '',
    tenure: view.get('tenure') ?? '',
    target: view.get('target') ?? '',
    status: view.get('status') ?? '',
    sort: view.get('sort') ?? HousingSort.LATEST,
  };
  const narrowed = filterHousingNotices(notices, { ...filters, hideIneligible: useMyConditions });
  const visible = showIneligible
    ? filterHousingNotices(notices, { ...filters, hideIneligible: false }).visible
    : narrowed.visible;
  const filtered = fields.some(({ key }) => view.has(key)) || view.has('q');

  const conditionSearch = new URLSearchParams(view);
  conditionSearch.set('conditions', CONDITIONS_ON);

  return (
    <div className="grid min-w-0 gap-3">
      <SearchForm
        destinations={[
          { href: '/housing', title: '주택 공고 검색', label: '공고명, 지역, 공급기관 검색' },
        ]}
        query={filters.query}
        className="hub-catalog-search"
        appearance="soft"
      />
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {fields.map(({ key, label, options }) => {
          // 목록에서 사라진 값으로 열어도 무엇으로 걸렀는지 보이게 한다.
          const value = view.get(key) ?? '';
          const choices = !value || options.includes(value) ? options : [value, ...options];
          return (
            <Select
              key={key}
              aria-label={label}
              appearance="filter"
              highlighted={Boolean(value)}
              value={value}
              onValueChange={(next) => changeView(key, next)}
            >
              <SelectItem value="">{label}</SelectItem>
              {choices.map((option) => (
                <SelectItem key={option} value={option}>
                  {formatRegion(option)}
                </SelectItem>
              ))}
            </Select>
          );
        })}
        {filtered && (
          // 좁은 화면에서는 혼자 한 줄을 차지하지 않게 아래 줄에 둔다.
          <FilterResetButton onClick={resetFilters} className="max-sm:hidden" />
        )}
      </div>
      <div
        id="my-conditions"
        className="flex scroll-mt-4 flex-wrap items-center gap-x-4 gap-y-1 text-sm"
      >
        {conditionsFailed ? (
          <p role="status" className="text-hub-muted">
            저장한 내 조건을 불러오지 못했어요. 새로고침해 주세요.
          </p>
        ) : hasConditions ? (
          <>
            <Button
              type="button"
              variant={useMyConditions ? 'primary' : 'secondary'}
              className="min-h-11 rounded-md px-4 font-semibold"
              aria-pressed={useMyConditions}
              onClick={() => changeView('conditions', useMyConditions ? '' : CONDITIONS_ON)}
            >
              내 조건 검색
            </Button>
            <Link
              href={housingConditionPath(view)}
              className="text-hub-muted hover:text-hub-ink inline-flex min-h-11 items-center font-medium hover:underline hover:underline-offset-4"
            >
              조건 수정
            </Link>
          </>
        ) : (
          <Button
            asChild
            variant="secondary"
            className="inline-flex min-h-11 items-center rounded-md px-4 font-semibold"
          >
            <Link
              href={
                signedIn ? housingConditionPath(view) : loginPath(`/housing?${conditionSearch}`)
              }
            >
              내 조건 검색
            </Link>
          </Button>
        )}
        {filtered && <FilterResetButton onClick={resetFilters} className="ml-auto sm:hidden" />}
      </div>
      <section className="hub-catalog-results scroll-mt-4" aria-labelledby="notices-heading">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="notices-heading" className="hub-list-heading">
            공고 목록{' '}
            <span className="text-hub-muted text-sm font-medium tabular-nums" aria-live="polite">
              {visible.length}건
            </span>
          </h2>
          <Select
            aria-label="공고 정렬"
            appearance="custom"
            className="text-hub-muted hover:bg-hub-filter-surface min-h-11 rounded-md px-2 text-sm font-semibold [&_svg]:size-3"
            value={filters.sort}
            onValueChange={(value) => changeView('sort', value === HousingSort.LATEST ? '' : value)}
          >
            <SelectItem value={HousingSort.LATEST}>최신순</SelectItem>
            <SelectItem value={HousingSort.DEADLINE}>마감임박순</SelectItem>
          </Select>
        </div>
        {useMyConditions && (
          <div className="text-hub-muted mb-3 text-sm">
            <p>저장한 조건으로 미리 확인한 결과예요. 최종 자격은 공급기관이 판단해요.</p>
            {narrowed.hidden > 0 && (
              <p className="flex flex-wrap items-center gap-x-2">
                부적합 공고 {narrowed.hidden}건을 {showIneligible ? '함께 보고 있어요' : '숨겼어요'}
                <Button
                  type="button"
                  className="text-hub-accent min-h-11 cursor-pointer font-semibold underline underline-offset-4"
                  onClick={() => setShowIneligible(!showIneligible)}
                >
                  {showIneligible ? '숨기기' : '펼치기'}
                </Button>
              </p>
            )}
          </div>
        )}
        {visible.length === 0 && (
          <div
            className="border-hub-line grid justify-items-center gap-3 border-t px-4 py-12 text-center text-sm"
            role="status"
          >
            <p className="font-semibold">
              {notices.length
                ? '조건에 맞는 공고가 없어요.'
                : '지금 접수 중이거나 예정인 수도권 임대 공고가 없어요.'}
            </p>
            {filtered && (
              <Button type="button" variant="secondary" className="min-h-11" onClick={resetFilters}>
                필터 초기화
              </Button>
            )}
          </div>
        )}
        <ul className="hub-results empty:hidden">
          {visible.map((notice) => (
            <li
              key={notice.slug}
              className={cn(
                'hover:bg-hub-row-hover focus-within:bg-hub-row-hover',
                savedSlugs && 'grid grid-cols-[minmax(0,1fr)_auto] items-start',
              )}
            >
              <Link
                href={`/housing/${notice.slug}${view.size ? `?${view}` : ''}`}
                prefetch={false}
                className="grid min-w-0 items-start gap-2 py-4 focus-visible:-outline-offset-2 lg:grid-cols-[minmax(0,1fr)_minmax(10rem,13rem)] lg:gap-x-5"
              >
                <NoticeOverview notice={notice} />
                {useMyConditions && <NoticeAssessment notice={notice} />}
              </Link>
              {savedSlugs && (
                <div className="mt-1 pl-1">
                  <SaveNoticeButton
                    slug={notice.slug}
                    compact
                    saved={savedSlugs.includes(notice.slug)}
                    signedIn={signedIn}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

type NoticeProps = { notice: HousingNoticeSummary };

function NoticeOverview({ notice }: NoticeProps) {
  const { summary: location } = formatHousingLocations(notice.regions);
  const period = [
    notice.opensAt !== null && `${formatDate(notice.opensAt)} 시작`,
    notice.closesAt !== null && `${formatDate(notice.closesAt)} 마감`,
  ].filter(Boolean);
  return (
    <>
      <div className="grid min-w-0 gap-1">
        <h3 className="hub-result-title">
          {notice.title}
          {notice.isNew && <NewBadge />}
        </h3>
        <p className="text-hub-muted text-sm">
          {[
            notice.supplier,
            location,
            notice.supplyType || (notice.kind === MyhomeKind.RENT ? '공공임대' : '공공분양'),
            notice.tenure,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="text-hub-muted grid gap-0.5 text-sm tabular-nums">
        <span className="text-hub-ink font-semibold">{notice.applicationStatus}</span>
        {period.length
          ? period.map((text) => <span key={String(text)}>{text}</span>)
          : notice.announceDate && <span>공고일 {notice.announceDate.replaceAll('-', '. ')}</span>}
      </div>
    </>
  );
}

function NewBadge() {
  return (
    <Badge tone="new" className="relative -top-px ml-1.5 inline-block align-middle">
      NEW
    </Badge>
  );
}

function NoticeAssessment({ notice: { assessment } }: NoticeProps) {
  if (!assessment) return null;
  const reasons = assessment.items
    .filter(({ status }) => status === assessment.status && status !== AssessmentStatus.ELIGIBLE)
    .map(({ label, reason }) => `${label}: ${reason}`);
  return (
    <div className="text-hub-muted flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm lg:col-span-2">
      <Badge tone={assessment.status === AssessmentStatus.ELIGIBLE ? 'accent' : 'neutral'}>
        {assessment.status}
      </Badge>
      <span className="line-clamp-2 min-w-0 flex-1">
        {assessment.items.length
          ? reasons.slice(0, 2).join(' · ')
          : '상세가 정리되면 비교할 수 있어요.'}
      </span>
    </div>
  );
}
