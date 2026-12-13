import { connection } from 'next/server';
import { Suspense } from 'react';

import HousingNoticesLoading from '@/views/housing-notices/ui/HousingNoticesLoading';
import HousingNoticesView from '@/views/housing-notices/ui/HousingNoticesView';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { assessHousingNotice } from '@/entities/housing-notices/lib/assessHousingNotice';
import { currentHousingDetail } from '@/entities/housing-notices/lib/currentHousingDetail';
import { indexHousingRecruitments } from '@/entities/housing-notices/lib/indexHousingRecruitments';
import { isRentalListTarget } from '@/entities/housing-notices/lib/isRentalListTarget';
import { koreanToday } from '@/entities/housing-notices/lib/koreanToday';
import { toHousingNoticeSummary } from '@/entities/housing-notices/lib/toHousingNoticeSummary';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/housing',
  '신혼부부 주택 공고',
  '신혼부부가 신청할 수 있는 수도권 공공임대 공고와 모집 일정을 확인하세요.',
);

export default function Page() {
  return (
    <Suspense fallback={<HousingNoticesLoading />}>
      <HousingNotices />
    </Suspense>
  );
}

async function HousingNotices() {
  const [now, catalog, details, account] = await Promise.all([
    getRequestTime(),
    getMyhomeCatalog(),
    // 상세를 못 불러와도 카탈로그 정보로 목록은 보여준다.
    getHousingDetails().catch(() => []),
    getCurrentAccount(),
  ]);
  if (!catalog) throw new Error('주택 공고 목록이 없어요.');
  const [saved, household] = account
    ? await Promise.all([
        getSavedHousingNotices(account.id).catch(() => undefined),
        getHouseholdProfile(account.id).catch(() => undefined),
      ])
    : [[], null];

  const rows = new Map(details.map((row) => [row.notice_slug, row]));
  const notices = catalog.notices.flatMap((notice) => {
    const facts = currentHousingDetail(notice, rows.get(notice.slug))?.facts;
    if (!isRentalListTarget(notice, facts, now)) return [];
    return [
      {
        ...toHousingNoticeSummary(notice, facts, now),
        assessment: household
          ? assessHousingNotice(
              facts,
              household,
              notice.announceDate ?? koreanToday(now),
              notice.regions,
            )
          : undefined,
      },
    ];
  });
  const recruitments = indexHousingRecruitments(catalog.notices);

  return (
    <HousingNoticesView
      notices={notices}
      fetchedAt={catalog.fetchedAt}
      signedIn={Boolean(account)}
      hasConditions={Boolean(household)}
      conditionsFailed={household === undefined}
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
