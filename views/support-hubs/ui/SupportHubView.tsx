import Link from 'next/link';
import type { ReactNode } from 'react';

import { AdPlacement } from '@/shared/lib/adPlacements';
import AdSlot from '@/shared/ui/AdSlot';

import ChannelFollowCard from './ChannelFollowCard';

type Props = {
  housingMatch: ReactNode;
  /** 공고 섹션들. 급한 순서로 왼쪽 칸에 쌓인다. */
  highlights: ReactNode;
  benefits: ReactNode;
};

export default function SupportHubView({ housingMatch, highlights, benefits }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <header>
          <h1 className="hub-page-heading">신혼부부 지원 찾기</h1>
        </header>

        {housingMatch}

        <div className="mt-4 grid items-start gap-x-12 gap-y-10 sm:mt-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-y-10">{highlights}</div>
          <div className="grid min-w-0 gap-y-10">
            <section aria-labelledby="hub-benefits" className="min-w-0">
              <div className="border-hub-line hub-row -mx-3 flex items-center justify-between gap-3 border-b">
                <h2 id="hub-benefits" className="hub-list-heading">
                  지원 혜택
                </h2>
                <Link
                  href="/benefits"
                  aria-label="지원 혜택 모두 보기"
                  className="hub-source-link inline-flex min-h-11 shrink-0 items-center text-sm"
                >
                  모두 보기
                </Link>
              </div>
              {benefits}
            </section>
            <ChannelFollowCard />
            <AdSlot placement={AdPlacement.HOME} />
          </div>
        </div>
      </div>
    </main>
  );
}
