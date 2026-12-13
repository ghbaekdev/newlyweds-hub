import { connection } from 'next/server';
import { Suspense } from 'react';

import HousingMapLoading from '@/views/housing-maps/ui/HousingMapLoading';
import HousingMapView from '@/views/housing-maps/ui/HousingMapView';

import { initialMapBounds } from '@/features/housing-map/lib/initialMapBounds';
import { mapSearchParams } from '@/features/housing-map/lib/mapSearchParams';
import { toMapNotices } from '@/features/housing-map/lib/toMapNotices';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getGeocodedAddresses } from '@/entities/geocoded-addresses/api/getGeocodedAddresses';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { MarriageStatus } from '@/entities/household-profiles/model/types';
import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getHousingLocations } from '@/entities/housing-notices/api/getHousingLocations';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { indexHousingRecruitments } from '@/entities/housing-notices/lib/indexHousingRecruitments';
import { koreanToday } from '@/entities/housing-notices/lib/koreanToday';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

import { pageMetadata } from '../../_lib/seo';

export const metadata = pageMetadata(
  '/housing/map',
  '주택 공고 지도',
  '신혼부부가 신청할 수 있는 수도권 임대와 전국 분양 공고를 지도에서 위치와 주택형별로 비교하세요.',
);

export default function Page({ searchParams }: PageProps<'/housing/map'>) {
  return (
    <Suspense fallback={<HousingMapLoading />}>
      <HousingMap searchParams={searchParams} />
    </Suspense>
  );
}

async function HousingMap({ searchParams }: Pick<PageProps<'/housing/map'>, 'searchParams'>) {
  // 상세·위치·분양·주소 사전을 못 불러와도 카탈로그만으로 화면은 연다.
  const [now, params, catalog, details, locations, snapshot, geocoded, account] = await Promise.all(
    [
      requestTime(),
      searchParams,
      getMyhomeCatalog(),
      getHousingDetails().catch(() => []),
      getHousingLocations().catch(() => []),
      getSaleSnapshot().catch(() => null),
      getGeocodedAddresses().catch(() => []),
      getCurrentAccount(),
    ],
  );
  if (!catalog) throw new Error('주택 공고 목록이 없어요.');
  const [saved, household] = account
    ? await Promise.all([
        getSavedHousingNotices(account.id).catch(() => undefined),
        getHouseholdProfile(account.id).catch(() => undefined),
      ])
    : [[], null];

  // 저장은 모집 공고 slug로 남아 있을 수 있어 목록과 같이 대표 공고 slug로 바꾼다.
  const recruitments = indexHousingRecruitments(catalog.notices);
  const notices = toMapNotices({
    catalog: catalog.notices,
    facts: details,
    locations,
    snapshot,
    geocoded,
    household: household ?? null,
    savedSlugs: (saved ?? []).map(
      ({ notice_slug }) => recruitments.get(notice_slug)?.slug ?? notice_slug,
    ),
    now,
  });
  const { filters, selection } = mapSearchParams({
    get: (key) => {
      const value = params[key];
      return typeof value === 'string' ? value : null;
    },
  });

  return (
    <HousingMapView
      notices={notices}
      appKey={process.env.KAKAO_JAVASCRIPT_KEY}
      initial={{
        filters,
        selection,
        fitTo: initialMapBounds(notices, selection, household?.desired_regions ?? []),
      }}
      today={koreanToday(now)}
      signedIn={Boolean(account)}
      hasConditions={Boolean(household)}
      conditionsFailed={household === undefined}
      preferNewlywed={
        household?.marriage_status === MarriageStatus.PROSPECTIVE ||
        household?.marriage_status === MarriageStatus.MARRIED
      }
    />
  );
}

async function requestTime() {
  await connection();
  return Date.now();
}
