import { ChevronRight, Gift, House } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

type Props = {
  notices: ReactNode;
  benefits: ReactNode;
};

export default function SupportHubView({ notices, benefits }: Props) {
  const sections = [
    { id: 'housing', title: '주택 공고', href: '/housing', Icon: House, content: notices },
    { id: 'benefits', title: '지원 혜택', href: '/benefits', Icon: Gift, content: benefits },
  ] as const;

  return (
    <main className="hub-page">
      <div className="hub-container pt-9 pb-14 sm:pt-14">
        <header className="mb-9 sm:mb-12">
          <h1 className="text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
            신혼부부 지원 찾기
          </h1>
          <p className="text-hub-muted mt-2">공공주택 모집 일정과 지역별 지원 혜택을 확인하세요.</p>
        </header>

        <div className="grid gap-8 sm:gap-10">
          {sections.map(({ id, title, href, Icon, content }) => (
            <section key={id} aria-labelledby={`hub-${id}`}>
              <div className="flex items-center justify-between gap-3">
                <h2
                  id={`hub-${id}`}
                  className="flex items-center gap-3 text-xl font-bold sm:text-2xl"
                >
                  <span className="bg-hub-soft text-hub-accent rounded-lg p-2.5">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  {title}
                </h2>
                <Link
                  href={href}
                  aria-label={`${title} 모두 보기`}
                  className="text-hub-accent flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold hover:underline"
                >
                  모두 보기 <ChevronRight size={16} aria-hidden="true" />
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
