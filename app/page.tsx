import { connection } from 'next/server';
import { Suspense } from 'react';

import BenefitsPreview from '@/views/support-hubs/ui/BenefitsPreview';
import HousingPreview from '@/views/support-hubs/ui/HousingPreview';
import SupportHubView from '@/views/support-hubs/ui/SupportHubView';

import { getBenefits } from '@/entities/benefits/api/getBenefits';
import { BenefitRelevance } from '@/entities/benefits/model/types';
import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { currentHousingDetail } from '@/entities/housing-notices/lib/currentHousingDetail';
import { isHousingDetailTarget } from '@/entities/housing-notices/lib/isHousingDetailTarget';
import { isNewlywedNotice } from '@/entities/housing-notices/lib/isNewlywedNotice';
import { toHousingNoticeSummary } from '@/entities/housing-notices/lib/toHousingNoticeSummary';
import { HousingTarget } from '@/entities/housing-notices/model/housingDetail';

import LoadingSkeleton from '@/shared/ui/LoadingSkeleton';

import { pageMetadata, siteDescription, siteTitle } from './_lib/seo';

export const metadata = pageMetadata('/', siteTitle, siteDescription);

export default function Home() {
  return (
    <SupportHubView
      notices={
        <Suspense
          fallback={<LoadingSkeleton variant="preview" label="주택 공고를 불러오는 중이에요." />}
        >
          <RecentNotices />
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

const newlywedTargets: HousingTarget[] = [
  HousingTarget.NEWLYWED,
  HousingTarget.ENGAGED,
  HousingTarget.NEWBORN,
];

async function RecentNotices() {
  const [now, catalog, details] = await Promise.all([
    requestTime(),
    getMyhomeCatalog().catch(() => null),
    getHousingDetails().catch(() => []),
  ]);
  if (!catalog) return <HousingPreview notices={null} />;

  const rows = new Map(details.map((row) => [row.notice_slug, row]));
  const notices = catalog.notices
    .flatMap((notice) => {
      const facts = currentHousingDetail(notice, rows.get(notice.slug))?.facts;
      const forNewlyweds =
        isNewlywedNotice(notice.title) ||
        facts?.targetGroups.some((target) => newlywedTargets.includes(target));
      return forNewlyweds && isHousingDetailTarget(notice, facts, now)
        ? [toHousingNoticeSummary(notice, facts, now)]
        : [];
    })
    .slice(0, 4);
  return <HousingPreview notices={notices} />;
}

async function RecentBenefits() {
  const benefits = await getBenefits().catch(() => null);
  const previews = benefits
    ?.filter((item) => item.relevance === BenefitRelevance.CORE && !item.stale_suspect)
    .slice(0, 4);
  return <BenefitsPreview benefits={previews ?? null} />;
}

async function requestTime() {
  await connection();
  return Date.now();
}
