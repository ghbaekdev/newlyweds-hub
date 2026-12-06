'use client';

import { CalendarDays, MapPin, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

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
import NoticeLinkIndicator from './NoticeLinkIndicator';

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
};

export default function HousingNoticeList({
  notices,
  savedSlugs,
  signedIn,
  personalized,
  desiredRegions,
  budget,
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
  const hasFilters = useMyConditions || Boolean(query) || Object.values(filters).some(Boolean);

  return (
    <div className="hub-catalog">
      <SearchForm
        destinations={[
          { href: '/housing', title: '주택 공고 검색', label: '공고명, 지역, 공급기관으로 검색' },
        ]}
        query={query}
        className="hub-catalog-search"
      />
      <FilterPanel hasConditions={hasFilters}>
        <div className="grid gap-3 text-sm">
          {personalized && (
            <div className="bg-hub-soft grid scroll-mt-4 gap-1.5 rounded-md px-3 py-2.5">
              <Label className="flex cursor-pointer items-center gap-2 font-semibold">
                <Checkbox
                  checked={useMyConditions}
                  onCheckedChange={(checked) =>
                    changeFilter('conditions', checked === true ? '' : 'off')
                  }
                  aria-describedby={desiredRegions.length ? 'saved-housing-regions' : undefined}
                />
                내 조건 적용
              </Label>
              {desiredRegions.length > 0 && (
                <p
                  id="saved-housing-regions"
                  className="text-hub-muted pl-6 text-xs leading-relaxed"
                >
                  {desiredRegions.map((region) => region.replace('|', ' ')).join(', ')}
                </p>
              )}
              <Link
                href={housingConditionPath(returnQuery)}
                className="text-hub-accent pl-6 text-xs underline"
              >
                조건 수정
              </Link>
            </div>
          )}
          {fields.map(
            ({ key, label, options }) =>
              options.length > 0 && (
                <Label key={key} className="text-hub-muted grid gap-1 font-semibold">
                  {label}
                  <Select
                    aria-label={label}
                    value={filters[key]}
                    onValueChange={(value) => changeFilter(key, value)}
                  >
                    <SelectItem value={HousingFilter.ALL}>
                      {key === 'region' && useMyConditions
                        ? '저장한 희망 지역'
                        : key === 'applicationStatus'
                          ? '기본 접수 상태'
                          : '전체'}
                    </SelectItem>
                    {options.map(([value, text]) => (
                      <SelectItem key={value} value={value}>
                        {text}
                      </SelectItem>
                    ))}
                  </Select>
                </Label>
              ),
          )}
          {useMyConditions && (
            <Label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={showIneligible}
                onCheckedChange={(checked) =>
                  changeFilter('includeIneligible', checked === true ? 'yes' : '')
                }
              />
              미충족 공고도 보기
            </Label>
          )}
          {useMyConditions && (
            <Label className="text-hub-muted grid gap-1 font-semibold">
              정렬
              <Select
                aria-label="맞춤 공고 정렬"
                value={sort}
                onValueChange={(value) => changeFilter('sort', value)}
              >
                <SelectItem value={HousingSort.CONDITIONS}>조건순</SelectItem>
                <SelectItem value={HousingSort.DEADLINE}>마감순</SelectItem>
              </Select>
            </Label>
          )}
          {useMyConditions && (
            <Label className="text-hub-muted grid gap-1 font-semibold">
              자격 판정
              <Select
                aria-label="자격 판정"
                value={assessment ?? ''}
                onValueChange={(value) => changeFilter('assessment', value)}
              >
                <SelectItem value="">전체</SelectItem>
                <SelectItem value={MatchStatus.ELIGIBLE}>{MatchStatus.ELIGIBLE}</SelectItem>
                <SelectItem value={MatchStatus.UNKNOWN}>{MatchStatus.UNKNOWN}</SelectItem>
              </Select>
            </Label>
          )}
          <Button type="button" onClick={reset} variant="reset">
            기본 조건으로
          </Button>
        </div>
      </FilterPanel>
      <section
        id={personalized ? 'my-conditions' : undefined}
        className="hub-catalog-results scroll-mt-4"
        aria-labelledby="notices-heading"
      >
        <h2 id="notices-heading" className="hub-list-heading">
          공고 목록{' '}
          <span
            className="bg-hub-soft text-hub-accent rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums"
            aria-live="polite"
          >
            {visible.length}건
          </span>
        </h2>
        {useMyConditions && (
          <p className="bg-hub-soft text-hub-ink mx-3 mb-3 rounded-lg px-3 py-2 text-sm sm:mx-4">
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
            <Search size={22} aria-hidden="true" className="text-hub-accent" />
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
        {visible.length > 0 && (
          <div
            aria-hidden="true"
            className="bg-hub-soft text-hub-muted hidden grid-cols-[minmax(0,1fr)_13rem_4rem] gap-5 px-5 py-2.5 text-sm font-semibold lg:grid"
          >
            <span>공고명 · 공급 지역 · 유형</span>
            <span>접수 일정</span>
            <span>{savedSlugs ? '관심 공고' : ''}</span>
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
            return (
              <li
                key={notice.slug}
                className={cn(
                  'hover:has-[>a:hover]:bg-hub-row-hover has-[>a:focus-visible]:bg-hub-row-hover motion-safe:transition-colors',
                  savedSlugs && 'grid grid-cols-[minmax(0,1fr)_auto] items-center pr-2',
                )}
              >
                <Link
                  href={`/housing/${notice.slug}${detailQuery.size ? `?${detailQuery}` : ''}${notice.match && useMyConditions ? '#housing-match' : ''}`}
                  prefetch={false}
                  className="group flex min-w-0 items-start justify-between gap-3 px-4 py-3.5 focus-visible:-outline-offset-2 sm:px-5"
                >
                  <div className="grid min-w-0 flex-1 items-start gap-2 lg:grid-cols-[minmax(0,1fr)_minmax(10rem,13rem)] lg:gap-x-5">
                    <div className="grid min-w-0 gap-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span className="bg-hub-soft text-hub-accent rounded-md px-2 py-1">
                          {notice.supplier || kindLabels[notice.kind]}
                        </span>
                        {notice.cancelled ? (
                          <span className="rounded-md bg-red-50 px-2 py-1 text-red-800">
                            취소된 공고
                          </span>
                        ) : (
                          notice.applicationStatus && (
                            <span
                              className={cn(
                                'rounded-md px-2 py-1',
                                notice.applicationStatus === ApplicationStatus.OPEN
                                  ? 'bg-hub-accent text-white'
                                  : notice.applicationStatus === ApplicationStatus.UPCOMING
                                    ? 'bg-amber-50 text-amber-900'
                                    : 'bg-hub-row-hover text-hub-muted',
                              )}
                            >
                              {notice.applicationStatus}
                            </span>
                          )
                        )}
                      </div>
                      <h3 className="text-base leading-snug font-bold group-hover:underline">
                        {notice.title}
                      </h3>
                      <p className="text-hub-muted flex items-start gap-1.5 text-sm">
                        <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                        <span>
                          {[
                            notice.matchedLocation || notice.location,
                            notice.supplier && kindLabels[notice.kind],
                            notice.supplyType,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </p>
                    </div>
                    <div className="text-hub-muted flex items-start gap-1.5 text-sm tabular-nums">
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
                    {notice.match && notice.match.status !== MatchStatus.CLOSED && (
                      <div className="border-hub-line text-hub-muted mt-1 space-y-1 border-l-2 pl-3 text-sm lg:col-span-2">
                        <p className="text-hub-accent font-semibold">{notice.match.status}</p>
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
