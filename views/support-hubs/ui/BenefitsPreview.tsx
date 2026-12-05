import { ArrowRight } from 'lucide-react';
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
          <li key={benefit.service_id}>
            <Link
              href={`/benefits#benefit-${benefit.service_id}`}
              className="group hover:bg-hub-row-hover grid min-h-24 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3.5 focus-visible:-outline-offset-2 motion-safe:transition-colors sm:px-5"
            >
              <div className="space-y-1.5">
                <span className="bg-hub-soft text-hub-accent inline-block rounded-md px-2 py-1 text-xs font-semibold">
                  {BenefitCategoryLabel[benefit.category] ?? benefit.category}
                </span>
                <h3 className="text-base leading-snug font-bold group-hover:underline">
                  {benefit.name}
                </h3>
                {area && <p className="text-hub-muted text-sm">{area}</p>}
                {benefit.amount_text && (
                  <p className="text-hub-ink line-clamp-2 text-sm font-medium">
                    {benefit.amount_text}
                  </p>
                )}
              </div>
              <ArrowRight aria-hidden="true" size={17} className="text-hub-accent" />
            </Link>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="text-hub-muted px-4 py-4 text-sm sm:px-5">
      {benefits ? '표시할 지원 혜택이 없습니다.' : '지원 혜택 요약을 불러오지 못했습니다.'}
    </p>
  );
}
