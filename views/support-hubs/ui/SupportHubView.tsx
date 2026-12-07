import Link from 'next/link';
import type { ReactNode } from 'react';

import SearchForm from '@/shared/ui/SearchForm';

type Props = {
  notices: ReactNode;
  benefits: ReactNode;
};

export default function SupportHubView({ notices, benefits }: Props) {
  const sections = [
    { id: 'housing', title: '주택 공고', href: '/housing', content: notices },
    { id: 'benefits', title: '지원 혜택', href: '/benefits', content: benefits },
  ] as const;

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

        <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
          {sections.map(({ id, title, href, content }) => (
            <section key={id} aria-labelledby={`hub-${id}`} className="min-w-0">
              <div className="border-hub-line flex items-center justify-between gap-3 border-b">
                <h2 id={`hub-${id}`} className="hub-list-heading">
                  {title}
                </h2>
                <Link
                  href={href}
                  aria-label={`${title} 모두 보기`}
                  className="hub-source-link inline-flex min-h-11 shrink-0 items-center text-sm"
                >
                  모두 보기
                </Link>
              </div>
              {content}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
