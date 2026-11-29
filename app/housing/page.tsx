import { connection } from 'next/server';
import { Suspense } from 'react';

import HousingNoticesView from '@/views/housing-notices/ui/HousingNoticesView';

import { summarizeHousingEligibility } from '@/features/housing-eligibility/lib/summarizeHousingEligibility';
import {
  personalizeNotices,
  withApplicationStatus,
} from '@/features/housing-filters/lib/personalizeNotices';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getMyhomeNoticeDetails } from '@/entities/housing-notices/api/getMyhomeNoticeDetails';
import { toMyhomeNoticeSummary } from '@/entities/housing-notices/lib/toMyhomeNoticeSummary';
import type { MyhomeCatalog } from '@/entities/housing-notices/model/myhomeCatalog';
import { MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { samplePdfHashes } from '@/entities/housing-notices/model/samplePdfHashes';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/housing',
  '신혼부부 주택 공고',
  '신혼부부가 신청할 수 있는 공공임대·공공분양 공고와 모집 일정을 확인하세요.',
);

export default async function Page() {
  const catalog = await getMyhomeCatalog().catch(() => null);
  const samples = getMyhomeNoticeDetails();
  const notices =
    catalog?.notices
      .filter((item) => !item.duplicateOf)
      .map((item) => {
        const summary = toMyhomeNoticeSummary(item);
        if (
          item.pdfStatus !== MyhomePdfStatus.PARSED ||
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
    <Suspense fallback={<HousingNoticesView notices={notices} fetchedAt={catalog?.fetchedAt} />}>
      <HousingAccountList notices={notices} fetchedAt={catalog?.fetchedAt} catalog={catalog} />
    </Suspense>
  );
}

async function HousingAccountList({
  notices,
  fetchedAt,
  catalog,
}: React.ComponentProps<typeof HousingNoticesView> & { catalog: MyhomeCatalog | null }) {
  const account = await getCurrentAccount();
  const [saved, household] = account
    ? await Promise.all([
        getSavedHousingNotices(account.id).catch(() => null),
        getHouseholdProfile(account.id).catch(() => undefined),
      ])
    : [[], null];
  const desired = household?.desired_regions ?? [];
  const hasHouseholdConditions =
    household != null &&
    Object.entries(household).some(([key, value]) => key !== 'desired_regions' && value != null);
  const now = await getRequestTime();
  const catalogItems = new Map(
    (catalog?.verificationUnavailable ? [] : catalog?.notices)?.map((item) => [item.slug, item]),
  );
  const withEligibility = (notice: (typeof notices)[number], desiredRegions?: string[]) => {
    const result = summarizeHousingEligibility(
      notice.slug,
      catalogItems.get(notice.slug),
      household ?? null,
      now,
      desiredRegions,
    );
    return {
      ...notice,
      eligibilityLabel: result.label,
      eligibilityStatus: result.status,
      regions: result.regions ?? notice.regions,
      applicationPeriods: result.periods ?? notice.applicationPeriods,
    };
  };
  const personalized = desired.length
    ? personalizeNotices(
        notices.map((notice) => withEligibility(notice, desired)),
        desired,
        now,
      )
    : undefined;
  return (
    <HousingNoticesView
      notices={notices.map((notice) =>
        withApplicationStatus(hasHouseholdConditions ? withEligibility(notice) : notice, now),
      )}
      fetchedAt={fetchedAt}
      personalized={personalized}
      desiredRegions={desired}
      hasHouseholdConditions={hasHouseholdConditions}
      profileUnavailable={Boolean(account) && household === undefined}
      signedIn={Boolean(account)}
      savedSlugs={saved?.map((notice) => notice.notice_slug)}
    />
  );
}

async function getRequestTime() {
  await connection();
  return Date.now();
}
