import { Suspense } from 'react';

import BenefitsPreview from '@/views/support-hubs/ui/BenefitsPreview';
import HousingPreview from '@/views/support-hubs/ui/HousingPreview';
import SupportHubView from '@/views/support-hubs/ui/SupportHubView';

import { getBenefits } from '@/entities/benefits/api/getBenefits';
import { BenefitRelevance } from '@/entities/benefits/model/types';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getMyhomeNoticeDetails } from '@/entities/housing-notices/api/getMyhomeNoticeDetails';
import { isNewlywedNotice } from '@/entities/housing-notices/lib/isNewlywedNotice';
import { toMyhomeNoticeSummary } from '@/entities/housing-notices/lib/toMyhomeNoticeSummary';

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

async function RecentNotices() {
  const catalog = await getMyhomeCatalog().catch(() => undefined);
  const notices = catalog
    ? catalog.notices
        .filter(({ title, duplicateOf }) => !duplicateOf && isNewlywedNotice(title))
        .slice(0, 2)
        .map(toMyhomeNoticeSummary)
    : catalog === null
      ? getMyhomeNoticeDetails().slice(0, 2)
      : null;
  return <HousingPreview notices={notices} />;
}

async function RecentBenefits() {
  const benefits = await getBenefits().catch(() => null);
  const previews = benefits
    ?.filter((item) => item.relevance === BenefitRelevance.CORE && !item.stale_suspect)
    .slice(0, 2);
  return <BenefitsPreview benefits={previews ?? null} />;
}
