import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import {
  CONDITIONS_ON,
  housingConditionPath,
} from '@/features/housing-filters/lib/housingSearchParams';

const conditionExamples = ['희망 지역', '혼인·자녀', '주택 소유·소득'] as const;

type Props = { hasConditions?: boolean };

export default function HousingMatchCard({ hasConditions = false }: Props) {
  const matchPath = hasConditions
    ? `/housing?conditions=${CONDITIONS_ON}#my-conditions`
    : housingConditionPath(new URLSearchParams());

  return (
    <section
      aria-labelledby="hub-housing-match"
      className="bg-hub-filter-blue-surface mt-5 grid gap-4 rounded-2xl p-5 sm:mt-6 sm:p-7 md:flex md:items-center md:justify-between md:gap-8"
    >
      <div>
        <h2
          id="hub-housing-match"
          className="text-xl leading-tight font-bold tracking-tight sm:text-2xl"
        >
          내 조건에 맞는 주택 공고 찾기
        </h2>
        <p className="text-hub-muted mt-2 text-sm leading-relaxed sm:text-base">
          우리 가구의 조건을 입력하면 공고별 신청 요건을 미리 확인할 수 있어요.
        </p>
        <ul aria-label="입력하는 조건 예시" className="mt-4 flex flex-wrap gap-2">
          {conditionExamples.map((condition) => (
            <li
              key={condition}
              className="text-hub-filter-blue rounded-md bg-white px-2.5 py-1 text-sm font-medium"
            >
              {condition}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col items-start md:shrink-0 md:items-center">
        <Link
          href={matchPath}
          prefetch={false}
          className="bg-hub-accent inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold text-white hover:bg-blue-800 motion-safe:transition-colors sm:w-auto"
        >
          {hasConditions ? '맞춤 공고 보기' : '내 조건 입력하기'}
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
        <Link href="/housing" className="hub-source-link inline-flex min-h-11 items-center text-sm">
          전체 주택 공고 보기
        </Link>
      </div>
    </section>
  );
}
