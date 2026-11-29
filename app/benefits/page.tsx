import regions from '@/data/regions.json';
import { Suspense } from 'react';

import BenefitsView from '@/views/benefits/ui/BenefitsView';

import BenefitsBrowser from '@/features/benefit-filters/ui/BenefitsBrowser';

import { getBenefits } from '@/entities/benefits/api/getBenefits';

import LoadingSkeleton from '@/shared/ui/LoadingSkeleton';

import { pageMetadata } from '../_lib/seo';

export const metadata = pageMetadata(
  '/benefits',
  '신혼부부 지원 혜택',
  '신혼부부가 받을 수 있는 정부와 지자체 지원 혜택을 지역별로 찾아보세요.',
);

export default function Page() {
  return (
    <BenefitsView>
      <Suspense
        fallback={<LoadingSkeleton variant="catalog" label="지원 혜택 목록을 불러오는 중이에요." />}
      >
        <BenefitsContent />
      </Suspense>
    </BenefitsView>
  );
}

async function BenefitsContent() {
  const benefits = await getBenefits();
  return <BenefitsBrowser benefits={benefits} regions={regions} />;
}
