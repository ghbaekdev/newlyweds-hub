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
        <PageHeading title="지원 혜택">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              asChild
              variant="default"
              className="bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover inline-flex min-h-12 items-center rounded-[0.875rem] px-4.5 text-[0.9375rem] font-bold"
            >
              <Link href={personalizedBenefitsPath} prefetch={false}>
                우리 집에 맞는 혜택
              </Link>
            </Button>
            <Link
              href="/benefits/raw"
              className="text-hub-muted hover:text-hub-ink inline-flex min-h-11 items-center text-[0.9375rem] font-medium"
            >
              보조금24 원본 탐색
            </Link>
          </div>
        </PageHeading>
        {children}
      </div>
    </main>
  );
}
