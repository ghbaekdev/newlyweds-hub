import Link from 'next/link';

import { type Benefit, BenefitCategoryLabel, BenefitLevel } from '@/entities/benefits/model/types';

type Props = { benefits: Benefit[] | null };

export default function BenefitsPreview({ benefits }: Props) {
  return benefits?.length ? (
    <ul className="divide-hub-line divide-y">
      {benefits.map((benefit) => {
        const area =
          benefit.level === BenefitLevel.NATIONAL
            ? '전국'
            : [benefit.sido, benefit.sigungu].filter(Boolean).join(' ');
        return (
          <li key={benefit.service_id} className="max-sm:nth-[n+2]:hidden">
            <Link
              href={`/benefits#benefit-${benefit.service_id}`}
              className="group flex min-h-16 items-center justify-between gap-3 py-2"
            >
              <span className="grid gap-0.5">
                <span className="text-hub-muted text-sm">
                  {BenefitCategoryLabel[benefit.category] ?? benefit.category}
                  {area && ` · ${area}`}
                </span>
                <strong className="leading-snug group-hover:underline">{benefit.name}</strong>
              </span>
              <span aria-hidden="true" className="text-hub-accent">
                →
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="text-hub-muted py-2 text-sm">
      {benefits ? '표시할 지원 혜택이 없습니다.' : '지원 혜택 요약을 불러오지 못했습니다.'}
    </p>
  );
}
