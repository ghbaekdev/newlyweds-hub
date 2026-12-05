import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { personalizedBenefitsPath } from '@/features/personalized-benefits/lib/benefitPaths';

import Button from '@/shared/ui/Button';
import PageHeading from '@/shared/ui/PageHeading';

type Props = { children: ReactNode };

export default function BenefitsView({ children }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <PageHeading
          title="지원 혜택"
          description="거주 지역과 혼인 상태에 맞는 주거비·결혼·건강 지원을 찾아보세요."
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              asChild
              variant="primary"
              className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold"
            >
              <Link href={personalizedBenefitsPath} prefetch={false}>
                우리 집에 맞는 혜택
              </Link>
            </Button>
            <Link
              href="/benefits/raw"
              className="text-hub-accent inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold hover:underline"
            >
              보조금24 원본 탐색 <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </PageHeading>
        {children}
      </div>
    </main>
  );
}
