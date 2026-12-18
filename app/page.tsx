import { connection } from 'next/server';
import { cache, Suspense } from 'react';

import BenefitsPreview from '@/views/support-hubs/ui/BenefitsPreview';
import HousingMatchCard from '@/views/support-hubs/ui/HousingMatchCard';
import SupportHubView from '@/views/support-hubs/ui/SupportHubView';

import { pickHomeHighlights } from '@/widgets/home-highlights/lib/pickHomeHighlights';
import HighlightsLoading from '@/widgets/home-highlights/ui/HighlightsLoading';
import HighlightsPreview from '@/widgets/home-highlights/ui/HighlightsPreview';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getBenefits } from '@/entities/benefits/api/getBenefits';
import { BenefitRelevance } from '@/entities/benefits/model/types';
import { getViewerHouseholdProfile } from '@/entities/household-profiles/api/getViewerHouseholdProfile';
import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';

import LoadingSkeleton from '@/shared/ui/LoadingSkeleton';

import { pageMetadata, siteDescription, siteTitle } from './_lib/seo';

export const metadata = pageMetadata('/', siteTitle, siteDescription);

export default function Home() {
  return (
    <SupportHubView
      housingMatch={
        <Suspense fallback={<HousingMatchCard />}>
          <HousingMatch />
        </Suspense>
      }
      highlights={
        <Suspense fallback={<HighlightsLoading />}>
          <Highlights />
        </Suspense>
      }
      benefits={
        <Suspense
          fallback={<LoadingSkeleton variant="preview" label="지원 혜택을 불러오는 중이에요." />}
        >
          <RecentBenefits />
        </Suspense>
      }
    />
  );
}

async function HousingMatch() {
  const household = await currentHousehold();
  return <HousingMatchCard hasConditions={Boolean(household)} />;
}

async function Highlights() {
  // 임대와 분양 가운데 한쪽만 불러와도 받은 쪽 공고를 보여준다.
  const [now, catalog, facts, snapshot, household] = await Promise.all([
    requestTime(),
    getMyhomeCatalog().catch(() => null),
    getHousingDetails().catch(() => []),
    getSaleSnapshot().catch(() => null),
    currentHousehold(),
  ]);
  if (!catalog && !snapshot) return <HighlightsPreview groups={null} />;

  return (
    <HighlightsPreview
      partial={!catalog || !snapshot}
      groups={pickHomeHighlights({
        catalog: catalog?.notices ?? null,
        facts,
        snapshot,
        household,
        now,
      })}
    />
  );
}

async function RecentBenefits() {
  const benefits = await getBenefits().catch(() => null);
  const previews = benefits
    ?.filter((item) => item.relevance === BenefitRelevance.CORE && !item.stale_suspect)
    .slice(0, 4);
  return <BenefitsPreview benefits={previews ?? null} />;
}

const currentHousehold = cache(async function currentHousehold() {
  try {
    const account = await getCurrentAccount();
    return await getViewerHouseholdProfile(account?.id);
  } catch {
    return null;
  }
});

async function requestTime() {
  await connection();
  return Date.now();
}
