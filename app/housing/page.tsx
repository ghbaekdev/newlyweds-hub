import { connection } from 'next/server';
import { Suspense } from 'react';

import HousingNoticesView from '@/views/housing-notices/ui/HousingNoticesView';

import {
  housingConditionPath,
  housingSearchParams,
  resolveHousingRegions,
} from '@/features/housing-filters/lib/housingSearchParams';
import {
  personalizeNotices,
  withApplicationStatus,
} from '@/features/housing-filters/lib/personalizeNotices';
import { readHousingBudgetSession } from '@/features/housing-filters/model/housingBudgetSession';
import { getHousingMatchAnswers } from '@/features/housing-filters/model/housingMatchAnswers';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getMyhomeNoticeDetails } from '@/entities/housing-notices/api/getMyhomeNoticeDetails';
import { getRouteApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import { getReviewedHousingRoutes } from '@/entities/housing-notices/lib/getReviewedHousingRoutes';
import { indexHousingRecruitments } from '@/entities/housing-notices/lib/indexHousingRecruitments';
import {
  matchHousingRoutes,
  MatchStatus,
  parseHousingBudget,
  savedHousingBudget,
} from '@/entities/housing-notices/lib/matchHousingRoutes';
import { matchNoticeRegions } from '@/entities/housing-notices/lib/matchNoticeRegions';
import { toMyhomeNoticeSummary } from '@/entities/housing-notices/lib/toMyhomeNoticeSummary';
import type { MyhomeCatalog } from '@/entities/housing-notices/model/myhomeCatalog';
import { MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { samplePdfHashes } from '@/entities/housing-notices/model/samplePdfHashes';
import { MyhomeKind } from '@/entities/housing-notices/model/types';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

import { parseSearchQuery } from '@/shared/lib/parseSearchQuery';
import PageLoading from '@/shared/ui/PageLoading';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/housing',
  '신혼부부 주택 공고',
  '신혼부부가 신청할 수 있는 공공임대·공공분양 공고와 모집 일정을 확인하세요.',
);

export default async function Page({ searchParams }: PageProps<'/housing'>) {
  const catalog = await getMyhomeCatalog(true).catch(() => null);
  const samples = getMyhomeNoticeDetails();
  const notices =
    catalog?.notices
      .filter((item) => !item.duplicateOf)
      .map((item) => {
        const summary = toMyhomeNoticeSummary(item);
        if (
          item.pdfStatus !== MyhomePdfStatus.PARSED ||
          item.documentRevision ||
          item.pdfHash !== samplePdfHashes[item.slug]
        )
          return summary;
        const sample = samples.find((notice) => notice.slug === item.slug);
        return {
          ...summary,
          applicationPeriods: sample?.applicationPeriods,
          reviewNote: sample?.reviewNote,
        };
      }) ?? samples;

  return (
    <Suspense
      fallback={<PageLoading title="주택 공고" label="공고 목록을 불러오는 중이에요." catalog />}
    >
      <HousingAccountList
        notices={notices}
        fetchedAt={catalog?.fetchedAt}
        catalog={catalog}
        searchParams={searchParams}
      />
    </Suspense>
  );
}

async function HousingAccountList({
  notices,
  fetchedAt,
  catalog,
  searchParams,
}: React.ComponentProps<typeof HousingNoticesView> & {
  catalog: MyhomeCatalog | null;
  searchParams: PageProps<'/housing'>['searchParams'];
}) {
  const account = await getCurrentAccount();
  const [saved, household] = account
    ? await Promise.all([
        getSavedHousingNotices(account.id).catch(() => null),
        getHouseholdProfile(account.id).catch(() => undefined),
      ])
    : [[], null];
  const savedRegions = household?.desired_regions ?? [];
  const recruitments = indexHousingRecruitments(catalog?.notices ?? []);
  const [now, query] = await Promise.all([getRequestTime(), searchParams]);
  const desired = resolveHousingRegions(query.region, savedRegions);
  const budgetInput = await readHousingBudgetSession(account?.id);
  const { budget, invalid } = parseHousingBudget(budgetInput);
  const effectiveBudget = parseHousingBudget(
    budgetInput,
    savedHousingBudget(household?.housing_conditions),
  ).budget;
  const readAnswers =
    account && household ? await getHousingMatchAnswers(account.id, household) : undefined;
  const liveNotices = new Map(catalog?.notices.map((notice) => [notice.slug, notice]));
  const hasSavedConditions = [
    household?.applicant_residence_province,
    household?.partner_residence_province,
    household?.marriage_registered_on,
    household?.marriage_status,
    household?.household_size,
    household?.applicant_monthly_income_krw,
    household?.partner_monthly_income_krw,
    household?.applicant_home_ownership,
    household?.partner_home_ownership,
    ...Object.entries(household?.housing_conditions ?? {}).map(([key, value]) =>
      value === null && !key.endsWith('Krw') ? true : value,
    ),
  ].some((value) => (Array.isArray(value) ? value.length > 0 : value != null));
  const personalized =
    savedRegions.length || hasSavedConditions || Object.keys(budget).length
      ? personalizeNotices(notices, desired, now)
          .map((notice) => {
            const source = catalog?.verificationUnavailable
              ? undefined
              : liveNotices.get(notice.slug);
            const reviewed =
              notice.kind === MyhomeKind.RENT &&
              !invalid &&
              getReviewedHousingRoutes(source, household, readAnswers?.(notice.slug), desired);
            if (!reviewed) {
              return {
                ...notice,
                match: {
                  status: MatchStatus.UNKNOWN,
                  reasons: [
                    source?.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING
                      ? '정정공고의 신청 자격과 비용을 확인하고 있어요.'
                      : '공고 자료 확인 필요 · 최신 원문에서 신청 자격과 비용을 확인해야 해요.',
                  ],
                },
              };
            }
            const { matched, approximate } = matchNoticeRegions(
              desired,
              reviewed.routes.map(({ region }) => region),
            );
            if (desired.length && !matched.length && !approximate.length) return null;
            const result = matchHousingRoutes(reviewed.routes, desired, effectiveBudget, now, true);
            return {
              ...notice,
              applicationStatus: result.route
                ? getRouteApplicationStatus(result.route.period, now)
                : (result.applicationStatus ?? notice.applicationStatus),
              applicationPeriods: result.route ? [result.route.period] : notice.applicationPeriods,
              deadline: result.route?.period.closesOn
                ? Date.parse(
                    `${result.route.period.closesOn}T${result.route.period.closesAt || '23:59'}:00+09:00`,
                  )
                : undefined,
              match: {
                status: result.status,
                reasons: result.reasons,
                option: result.option,
                routeLabel: result.route?.label,
                routeId: result.route?.id,
                version: reviewed.version,
              },
            };
          })
          .filter((notice) => notice !== null)
      : undefined;
  const profileParams = housingSearchParams({
    get: (key) => (typeof query[key] === 'string' ? query[key] : null),
  });
  return (
    <HousingNoticesView
      notices={notices.map((notice) => withApplicationStatus(notice, now))}
      fetchedAt={fetchedAt}
      personalized={personalized}
      budget={budget}
      query={parseSearchQuery(query.q)}
      profilePath={housingConditionPath(profileParams)}
      invalidBudget={invalid || query.budgetError === '1'}
      desiredRegions={savedRegions}
      effectiveBudget={effectiveBudget}
      profileUnavailable={Boolean(account) && household === undefined}
      signedIn={Boolean(account)}
      savedSlugs={saved?.map(
        ({ notice_slug }) => recruitments.get(notice_slug)?.slug ?? notice_slug,
      )}
    />
  );
}

async function getRequestTime() {
  await connection();
  return Date.now();
}
