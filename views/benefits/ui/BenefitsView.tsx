import Link from 'next/link';
import type { ReactNode } from 'react';

import { personalizedBenefitsPath } from '@/features/personalized-benefits/lib/benefitPaths';

type Props = { children: ReactNode };

export default function BenefitsView({ children }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container pt-8 pb-14 sm:pt-10">
        <header className="mb-5 sm:mb-7">
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">지원 혜택</h1>
          <p className="text-hub-muted mt-2">지역별 주거비·결혼·건강 지원</p>
          <div className="flex flex-wrap items-center gap-x-4">
            <Link
              href={personalizedBenefitsPath}
              prefetch={false}
              className="text-hub-accent inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              우리 집에 맞는 혜택
            </Link>
            <Link
              href="/benefits/raw"
              className="text-hub-accent inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
            >
              보조금24 원본 탐색{' '}
              <span aria-hidden="true" className="ml-1">
                →
              </span>
            </Link>
          </div>
        </header>
        {children}
      </div>
    </main>
  );
}
