import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import PageHeading from '@/shared/ui/PageHeading';
import Skeleton from '@/shared/ui/Skeleton';

import { benefitGroupTabs, personalizedBenefitsDescription } from './PersonalizedBenefitsView';

/** PersonalizedBenefitsView와 같은 좁은 단. 지역 영역과 결과 목록만 스켈레톤으로 둔다. */
export default function PersonalizedBenefitsLoading() {
  return (
    <main className="hub-page" aria-busy="true">
      <div className="hub-reading hub-page-content">
        <div className="max-w-3xl">
          <Link
            href="/benefits"
            className="text-hub-accent -mt-2 mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline"
          >
            <ArrowLeft size={16} aria-hidden="true" /> 전체 지원 혜택
          </Link>
          <PageHeading title="우리 집에 맞는 혜택" description={personalizedBenefitsDescription} />
          <div aria-hidden="true" className="border-hub-line space-y-3 border-y py-4">
            <Skeleton className="h-6 w-24" />
            <Skeleton className="bg-hub-soft h-5 w-96 max-w-full" />
          </div>
          <div className="mt-7">
            <Skeleton className="h-7 w-40" />
            <div aria-hidden="true" className="my-3 flex flex-wrap gap-2">
              {benefitGroupTabs.map(([value, label]) => (
                <span
                  key={value}
                  className="text-hub-muted inline-flex min-h-11 items-center border-b-2 border-transparent px-3 text-sm font-semibold"
                >
                  {label}
                </span>
              ))}
            </div>
            <p role="status" className="sr-only">
              맞춤 혜택을 불러오는 중이에요.
            </p>
            {/* BenefitResults의 혜택 행: 지역·분류, 이름, 요약, 판정, 공식 안내 */}
            <ul aria-hidden="true" className="divide-hub-line divide-y">
              {[0, 1, 2].map((row) => (
                <li key={row} className="grid gap-2.5 py-4">
                  <Skeleton className="bg-hub-soft h-4 w-24" />
                  <Skeleton className={row % 2 ? 'h-6 w-40' : 'h-6 w-56'} />
                  <Skeleton className="bg-hub-soft h-4 w-full max-w-lg" />
                  <Skeleton className="bg-hub-soft h-6 w-48" />
                  <Skeleton className="h-5 w-16" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
