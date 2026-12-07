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
              className="bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover inline-flex min-h-11 items-center rounded-md px-3 text-sm font-semibold"
            >
              <Link href={personalizedBenefitsPath} prefetch={false}>
                우리 집에 맞는 혜택
              </Link>
            </Button>
            <Link
              href="/benefits/raw"
              className="hub-source-link inline-flex min-h-11 items-center text-sm"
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
