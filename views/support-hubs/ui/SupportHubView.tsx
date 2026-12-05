import { ArrowRight, Building2, Gift } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import SearchForm from '@/shared/ui/SearchForm';

type Props = {
  notices: ReactNode;
  benefits: ReactNode;
};

export default function SupportHubView({ notices, benefits }: Props) {
  const sections = [
    { id: 'housing', title: '주택 공고', href: '/housing', icon: Building2, content: notices },
    { id: 'benefits', title: '지원 혜택', href: '/benefits', icon: Gift, content: benefits },
  ] as const;

  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <header className="hub-blue-banner rounded-xl p-5 text-white sm:p-9">
          <h1 className="text-4xl leading-tight font-extrabold tracking-[-0.055em] sm:text-6xl">
            신혼부부 지원 찾기
          </h1>
          <p className="mt-2 max-w-xl text-blue-100">
            공공주택 모집 일정과 우리 지역의 지원 혜택을 한곳에서 확인하세요.
          </p>
          <SearchForm
            className="text-hub-ink mt-4 max-w-2xl rounded-lg bg-white p-3 sm:mt-5"
            destinations={[
              { href: '/housing', title: '주택 공고', label: '공고명 또는 지역 검색' },
              { href: '/benefits', title: '지원 혜택', label: '혜택명 또는 지역 검색' },
            ]}
          />
          <Link
            href="/housing#my-conditions"
            className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4 focus-visible:outline-white"
          >
            내 조건으로 공고 찾기 <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </header>

        <div className="mt-5 grid items-start gap-6 lg:grid-cols-[1.2fr_1fr] lg:gap-9">
          {sections.map(({ id, title, href, icon: Icon, content }) => (
            <section key={id} aria-labelledby={`hub-${id}`} className="hub-panel min-w-0">
              <div className="border-hub-line flex items-center justify-between gap-3 border-b px-4 py-2 sm:px-5">
                <h2
                  id={`hub-${id}`}
                  className="flex items-center gap-2 text-lg font-bold tracking-tight"
                >
                  <Icon size={20} aria-hidden="true" className="text-hub-accent shrink-0" />
                  {title}
                </h2>
                <Link
                  href={href}
                  aria-label={`${title} 모두 보기`}
                  className="text-hub-accent flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold hover:underline"
                >
                  모두 보기 <ArrowRight size={16} aria-hidden="true" />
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
