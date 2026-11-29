import Link from 'next/link';
import type { ReactNode } from 'react';

import Card from '@/shared/ui/Card';

const services = [
  { href: '/housing', label: '주택 공고', description: '공공임대·공공분양 모집 정보' },
  { href: '/benefits', label: '지원 혜택', description: '지역별 주거비·결혼·건강 지원' },
  {
    href: '/benefits/raw',
    label: '보조금24 원본 탐색',
    description: '보조금24 공공서비스 원본 정보',
  },
] as const;

type Props = {
  notices: ReactNode;
  benefits: ReactNode;
};

export default function SupportHubView({ notices, benefits }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container pt-8 pb-14 sm:pt-12">
        <header className="mb-6 sm:mb-8">
          <h1 className="text-4xl leading-tight font-bold tracking-[-0.055em] sm:text-6xl">
            신혼부부 지원 찾기
          </h1>
          <p className="text-hub-muted mt-2">주택 공고와 우리 지역의 지원 혜택을 확인하세요.</p>
        </header>
        <div className="grid items-start gap-4 md:grid-cols-[minmax(16rem,0.44fr)_minmax(0,1fr)] md:gap-6">
          <Card
            as="section"
            className="bg-hub-navy rounded-xl px-4 py-3 text-white sm:p-6"
            aria-labelledby="hub-services"
          >
            <h2 id="hub-services" className="mb-1 text-lg font-bold">
              서비스
            </h2>
            <ul className="divide-y divide-[#48657d]">
              {services.map(({ href, label, description }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="group flex min-h-16 items-center justify-between gap-3 py-2 sm:min-h-[4.5rem]"
                  >
                    <span className="grid gap-0.5">
                      <strong className="group-hover:underline group-hover:underline-offset-4">
                        {label}
                      </strong>
                      <span className="text-sm text-[#d3e1ef]">{description}</span>
                    </span>
                    <span aria-hidden="true" className="text-[#dceeff]">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <div className="grid gap-4">
            <Card
              as="section"
              className="border-hub-line rounded-xl border bg-white px-4 py-3 sm:px-5"
              aria-labelledby="hub-housing"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="hub-housing" className="text-lg font-bold">
                  주택 공고
                </h2>
                <Link
                  href="/housing"
                  className="text-hub-accent flex min-h-11 items-center text-sm font-bold hover:underline"
                >
                  공고 전체{' '}
                  <span aria-hidden="true" className="ml-1">
                    →
                  </span>
                </Link>
              </div>
              {notices}
            </Card>
            <Card
              as="section"
              className="border-hub-line rounded-xl border bg-white px-4 py-3 sm:px-5"
              aria-labelledby="hub-benefits"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="hub-benefits" className="text-lg font-bold">
                  지원 혜택
                </h2>
                <Link
                  href="/benefits"
                  className="text-hub-accent flex min-h-11 items-center text-sm font-bold hover:underline"
                >
                  혜택 전체{' '}
                  <span aria-hidden="true" className="ml-1">
                    →
                  </span>
                </Link>
              </div>
              {benefits}
            </Card>
          </div>
        </div>
      </div>
    </main>
  );
}
