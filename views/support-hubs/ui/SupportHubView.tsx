import Link from 'next/link';
import type { ReactNode } from 'react';

import SearchForm from '@/shared/ui/SearchForm';

type Props = {
  /** 공고 섹션들. 급한 순서로 왼쪽 칸에 쌓인다. */
  highlights: ReactNode;
  benefits: ReactNode;
};

const lists = [
  { href: '/housing', label: '임대 공고 모두 보기' },
  { href: '/housing/sales', label: '분양 공고 모두 보기' },
];

export default function SupportHubView({ highlights, benefits }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <header>
          <h1 className="hub-page-heading">신혼부부 지원 찾기</h1>
          <SearchForm
            appearance="soft"
            className="mt-4 max-w-2xl"
            destinations={[
              { href: '/housing', title: '주택 공고', label: '공고명 또는 지역 검색' },
              { href: '/benefits', title: '지원 혜택', label: '혜택명 또는 지역 검색' },
            ]}
          />
          <Link
            href="/housing#my-conditions"
            className="hub-source-link mt-2 inline-flex min-h-11 items-center text-sm font-semibold"
          >
            내 조건으로 공고 찾기
          </Link>
        </header>

        <div className="mt-8 grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-y-10">
            {highlights}
            <nav aria-label="공고 목록" className="flex flex-wrap gap-x-6">
              {lists.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="hub-source-link inline-flex min-h-11 items-center text-sm font-semibold"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          <section aria-labelledby="hub-benefits" className="min-w-0">
            <div className="border-hub-line flex items-center justify-between gap-3 border-b">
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
        </div>
      </div>
    </main>
  );
}
