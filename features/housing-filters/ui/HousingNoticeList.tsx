'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import { formatHousingLocations } from '@/entities/housing-notices/lib/formatHousingLocations';
import { ApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import { type HousingBudget, MatchStatus } from '@/entities/housing-notices/lib/matchHousingRoutes';
import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import { cn } from '@/shared/lib/cn';
import Button from '@/shared/ui/Button';
import Checkbox from '@/shared/ui/Checkbox';
import FilterPanel from '@/shared/ui/FilterPanel';
import Label from '@/shared/ui/Label';
import SearchForm from '@/shared/ui/SearchForm';
import Select, { SelectItem } from '@/shared/ui/Select';

import {
  allHousingRegions,
  housingConditionPath,
  housingFilterKeys,
  housingSearchParams,
  housingViewKeys,
} from '../lib/housingSearchParams';
import { filterHousingNotices, HousingFilter } from '../lib/personalizeNotices';
import { HousingSort, sortHousingMatches } from '../lib/sortHousingMatches';

const kindLabels = {
  [MyhomeKind.RENT]: '공공임대',
  [MyhomeKind.SALE]: '공공분양',
} as const;

const scheduleLabels = {
  [HousingFilter.ANY]: '전체 접수 상태',
  [HousingFilter.ACTIVE]: '접수 중·예정 및 일정 미확인',
  ...Object.fromEntries(Object.values(ApplicationStatus).map((status) => [status, status])),
};

type Props = {
  query?: string;
  personalized?: MyhomeNoticeSummary[];
  savedSlugs?: string[];
  signedIn?: boolean;
  notices: MyhomeNoticeSummary[];
  desiredRegions: string[];
  budget?: HousingBudget;
  budgetControl?: ReactNode;
  conditionSetup?: ReactNode;
};

export default function HousingNoticeList({
  notices,
  savedSlugs,
  signedIn,
  personalized,
  desiredRegions,
  budget,
  budgetControl,
  conditionSetup,
  query = '',
}: Props) {
  const defaults = {
    kind: HousingFilter.ALL,
    region: HousingFilter.ALL,
    supplier: HousingFilter.ALL,
    supplyType: HousingFilter.ALL,
    applicationStatus: HousingFilter.ALL,
  };
  const router = useRouter();
  const params = useSearchParams();
  const returnQuery = housingSearchParams(params);
  const useMyConditions = Boolean(personalized) && params.get('conditions') !== 'off';
  const showIneligible = useMyConditions && params.get('includeIneligible') === 'yes';
  const requestedAssessment = params.get('assessment');
  const assessment =
    useMyConditions &&
    (requestedAssessment === MatchStatus.ELIGIBLE || requestedAssessment === MatchStatus.UNKNOWN)
      ? requestedAssessment
      : null;

  function changeFilter(key: (typeof housingViewKeys)[number], value: string) {
    const next = housingSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(next.size ? `/housing?${next}` : '/housing', { scroll: false });
  }

  function reset() {
    const next = housingSearchParams(params);
    for (const key of housingViewKeys) next.delete(key);
    router.replace(next.size ? `/housing?${next}` : '/housing', { scroll: false });
  }

  const supplyTypes = [
    ...new Set(notices.flatMap((notice) => (notice.supplyType ? [notice.supplyType] : []))),
  ].sort((a, b) => a.localeCompare(b, 'ko'));
  const suppliers = [
    ...new Set(notices.flatMap((notice) => (notice.supplier ? [notice.supplier] : []))),
  ].sort((a, b) => a.localeCompare(b, 'ko'));
  const regions = [...new Set(notices.flatMap((notice) => notice.regions ?? []))].sort((a, b) =>
    a.localeCompare(b, 'ko'),
  );
  const fields = [
    {
      key: 'region',
      label: '공급 지역',
      options: [
        ...(useMyConditions ? [[allHousingRegions, '전체 지역']] : []),
        ...regions.map((value) => [value, value.replace('|', ' ')]),
      ],
    },
    { key: 'kind', label: '공급 구분', options: Object.entries(kindLabels) },
    {
      key: 'supplyType',
      label: '세부 공급 유형',
      options: supplyTypes.map((value) => [value, value]),
    },
    { key: 'supplier', label: '공급기관', options: suppliers.map((value) => [value, value]) },
    { key: 'applicationStatus', label: '접수 상태', options: Object.entries(scheduleLabels) },
  ] as const;

  const filters: Record<(typeof housingFilterKeys)[number], string> = {
    ...defaults,
    applicationStatus: useMyConditions ? HousingFilter.ACTIVE : HousingFilter.ALL,
  };
  for (const key of housingFilterKeys) {
    const value = params.get(key);
    if (key === 'region' && value === allHousingRegions && !useMyConditions) continue;
    if (
      value !== null &&
      (value === HousingFilter.ALL ||
        fields.find((field) => field.key === key)?.options.some(([option]) => option === value))
    ) {
      filters[key] = value;
    }
  }
  const filtered = filterHousingNotices(useMyConditions && personalized ? personalized : notices, {
    ...filters,
    region: filters.region === allHousingRegions ? undefined : filters.region,
    query,
  }).filter(
    ({ match }) =>
      (showIneligible || match?.status !== MatchStatus.INELIGIBLE) &&
      (!assessment || match?.status === assessment),
  );
  const sort =
    params.get('sort') === HousingSort.DEADLINE ? HousingSort.DEADLINE : HousingSort.CONDITIONS;
  const visible = useMyConditions ? sortHousingMatches(filtered, sort) : filtered;
  const detailFilterCount = [
    filters.supplier,
    filters.supplyType,
    showIneligible,
    assessment,
  ].filter(Boolean).length;
  const primaryFields = fields.filter(({ key }) => key !== 'supplier' && key !== 'supplyType');
  const detailFields = fields.filter(({ key }) => key === 'supplier' || key === 'supplyType');

  function renderFields(fieldList: typeof primaryFields | typeof detailFields) {
    return fieldList.map(({ key, label, options }) => {
      if (!options.length) return null;

      const value = filters[key];
      const usesSavedRegion = key === 'region' && useMyConditions && !value;
      const usesDefaultStatus =
        key === 'applicationStatus' &&
        value === (useMyConditions ? HousingFilter.ACTIVE : HousingFilter.ALL);
      const defaultLabel = key === 'region' && useMyConditions ? '희망 지역' : label;
      const triggerLabel = usesDefaultStatus
        ? '접수'
        : usesSavedRegion
          ? defaultLabel
          : key === 'applicationStatus' && value === HousingFilter.ACTIVE
            ? '접수 중·예정 등'
            : undefined;

      return (
        <Select
          key={key}
          aria-label={label}
          appearance="filter"
          highlighted={usesSavedRegion || Boolean(value && !usesDefaultStatus)}
          triggerLabel={triggerLabel}
          value={value}
          onValueChange={(next) => changeFilter(key, next)}
        >
          <SelectItem value={HousingFilter.ALL}>{defaultLabel}</SelectItem>
          {options.map(([option, text]) => (
            <SelectItem key={option} value={option}>
              {text}
            </SelectItem>
          ))}
        </Select>
      );
    });
  }

  return (
    <div className="grid min-w-0 gap-3">
      <SearchForm
        destinations={[
          { href: '/housing', title: '주택 공고 검색', label: '공고명, 지역, 공급기관 검색' },
        ]}
        query={query}
        className="hub-catalog-search"
        appearance="soft"
      />
      <FilterPanel
        primaryFilters={renderFields(primaryFields)}
        activeCount={detailFilterCount}
        reset={
          <Button type="button" onClick={reset} variant="reset" className="text-hub-muted text-sm">
            필터 초기화
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          {renderFields(detailFields)}
          {useMyConditions && (
            <>
              <Select
                aria-label="자격 판정"
                appearance="filter"
                highlighted={Boolean(assessment)}
                value={assessment ?? ''}
                onValueChange={(value) => changeFilter('assessment', value)}
              >
                <SelectItem value="">자격 판정</SelectItem>
                <SelectItem value={MatchStatus.ELIGIBLE}>{MatchStatus.ELIGIBLE}</SelectItem>
                <SelectItem value={MatchStatus.UNKNOWN}>{MatchStatus.UNKNOWN}</SelectItem>
              </Select>
              <Label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={showIneligible}
                  onCheckedChange={(checked) =>
                    changeFilter('includeIneligible', checked === true ? 'yes' : '')
                  }
                />
                미충족 공고도 보기
              </Label>
            </>
          )}
        </div>
      </FilterPanel>
      {personalized && (
        <div
          id="my-conditions"
          className="flex scroll-mt-4 flex-wrap items-center gap-x-4 gap-y-0.5 text-sm"
        >
          <Label className="inline-flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
            <Checkbox
              checked={useMyConditions}
              onCheckedChange={(checked) =>
                changeFilter('conditions', checked === true ? '' : 'off')
              }
            />
            내 조건 적용
          </Label>
          <Link
            href={housingConditionPath(returnQuery)}
            className="text-hub-muted hover:text-hub-ink inline-flex min-h-11 items-center font-medium hover:underline hover:underline-offset-4"
          >
            조건 수정
          </Link>
          {budgetControl}
        </div>
      )}
      <section className="hub-catalog-results mt-2 scroll-mt-4" aria-labelledby="notices-heading">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="notices-heading" className="hub-list-heading">
            공고 목록{' '}
            <span className="text-hub-muted text-sm font-medium tabular-nums" aria-live="polite">
              {visible.length}건
            </span>
          </h2>
          {conditionSetup}
          {useMyConditions && (
            <Select
              aria-label="맞춤 공고 정렬"
              appearance="custom"
              className="text-hub-muted hover:bg-hub-filter-surface min-h-11 rounded-md px-2 text-sm font-semibold [&_svg]:size-3"
              value={sort}
              onValueChange={(value) => changeFilter('sort', value)}
            >
              <SelectItem value={HousingSort.CONDITIONS}>조건순</SelectItem>
              <SelectItem value={HousingSort.DEADLINE}>마감순</SelectItem>
            </Select>
          )}
        </div>
        {useMyConditions && (
          <p className="text-hub-muted mb-4 text-sm">
            내 조건 적용 중 ·{' '}
            {filters.region === allHousingRegions
              ? '전체 지역'
              : filters.region
                ? filters.region.replace('|', ' ')
                : desiredRegions.map((region) => region.replace('|', ' ')).join(', ') ||
                  '전체 지역'}
            {budget?.deposit !== undefined &&
              ` · 보증금 ${budget.deposit.toLocaleString('ko-KR')}원 이하`}
            {budget?.monthlyRent !== undefined &&
              ` · 월세 ${budget.monthlyRent.toLocaleString('ko-KR')}원 이하`}
          </p>
        )}
        {visible.length === 0 && (
          <div
            className="border-hub-line text-hub-muted grid justify-items-center gap-2 border-t px-4 py-12 text-center text-sm"
            role="status"
          >
            <p className="text-hub-ink font-semibold">조건에 맞는 공고가 없습니다.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {filters.applicationStatus && filters.applicationStatus !== HousingFilter.ANY && (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11"
                  onClick={() => changeFilter('applicationStatus', HousingFilter.ANY)}
                >
                  접수 상태 제한 해제
                </Button>
              )}
              {useMyConditions && assessment !== MatchStatus.UNKNOWN && (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11"
                  onClick={() => changeFilter('assessment', MatchStatus.UNKNOWN)}
                >
                  추가 확인 필요 공고 보기
                </Button>
              )}
              {useMyConditions && (
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-11"
                  onClick={() => changeFilter('conditions', 'off')}
                >
                  내 조건 해제
                </Button>
              )}
            </div>
          </div>
        )}
        <ul className="hub-results empty:hidden">
          {visible.map((notice) => {
            const detailQuery = new URLSearchParams(returnQuery);
            if (useMyConditions) {
              detailQuery.set('conditions', 'on');
              if (notice.match?.routeId && notice.match.version) {
                detailQuery.set('route', notice.match.routeId);
                detailQuery.set('version', notice.match.version);
                if (notice.match.option) detailQuery.set('option', notice.match.option.id);
              }
            }
            const periods = notice.applicationPeriods;
            const catalog = notice.catalogPeriod;
            const { summary: location } = formatHousingLocations(
              (notice.matchedLocation || notice.location).split(','),
            );
            return (
              <li
                key={notice.slug}
                className={cn(
                  'hover:bg-hub-row-hover focus-within:bg-hub-row-hover',
                  savedSlugs && 'grid grid-cols-[minmax(0,1fr)_auto] items-center pr-2',
                )}
              >
                <Link
                  href={`/housing/${notice.slug}${detailQuery.size ? `?${detailQuery}` : ''}${notice.match && useMyConditions ? '#housing-match' : ''}`}
                  prefetch={false}
                  className="block min-w-0 px-2 py-4 focus-visible:-outline-offset-2 sm:px-3"
                >
                  <div className="grid min-w-0 flex-1 items-start gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(10rem,13rem)] lg:gap-x-5">
                    <div className="grid min-w-0 gap-1">
                      <h3 className="text-base leading-snug font-semibold sm:text-lg">
                        {notice.title}
                      </h3>
                      <p className="text-hub-muted text-sm">
                        {[notice.supplier, location, kindLabels[notice.kind], notice.supplyType]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="text-hub-muted grid gap-0.5 text-sm tabular-nums">
                      {(notice.cancelled || notice.applicationStatus) && (
                        <span className="text-hub-ink font-semibold">
                          {notice.cancelled ? '취소된 공고' : notice.applicationStatus}
                        </span>
                      )}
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
                    {notice.match && notice.match.status !== MatchStatus.CLOSED && (
                      <div className="border-hub-line text-hub-muted mt-1 space-y-1 border-l-2 pl-3 text-sm lg:col-span-2">
                        <p className="text-hub-ink font-semibold">{notice.match.status}</p>
                        {notice.match.routeLabel && !notice.match.option && (
                          <p>{notice.match.routeLabel}</p>
                        )}
                        {notice.match.option && (
                          <p>
                            {notice.match.status === MatchStatus.UNKNOWN && '임대조건 후보 · '}
                            {notice.match.routeLabel} · {notice.match.option.label} ·{' '}
                            {notice.match.option.kind}
                            {notice.match.option.depositKrw !== undefined &&
                              ` · 보증금 ${notice.match.option.depositKrw.toLocaleString('ko-KR')}원`}
                            {notice.match.option.monthlyRentKrw !== undefined &&
                              ` · 월세 ${notice.match.option.monthlyRentKrw.toLocaleString('ko-KR')}원`}
                          </p>
                        )}
                        {notice.match.reasons.length > 0 && (
                          <p className="line-clamp-2">
                            {notice.match.reasons.slice(0, 2).join(' · ')}
                          </p>
                        )}
                      </div>
                    )}
                    {notice.reviewNote && (
                      <p className="text-sm font-medium text-amber-900 lg:col-span-2">
                        {notice.reviewNote}
                      </p>
                    )}
                  </div>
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
