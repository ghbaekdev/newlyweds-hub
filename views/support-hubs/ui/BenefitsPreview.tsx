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
              className="hover:bg-hub-row-hover block px-2 py-4 focus-visible:-outline-offset-2"
            >
              <h3 className="text-base leading-snug font-semibold sm:text-lg">{benefit.name}</h3>
              <p className="text-hub-muted mt-1 text-sm">
                {[area, BenefitCategoryLabel[benefit.category] ?? benefit.category]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {benefit.amount_text && (
                <p className="text-hub-ink mt-0.5 line-clamp-2 text-sm font-medium">
                  {benefit.amount_text}
                </p>
              )}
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
