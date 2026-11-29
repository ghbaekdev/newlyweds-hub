import Link from 'next/link';

import { type Benefit, BenefitCategoryLabel, BenefitLevel } from '@/entities/benefits/model/types';

type Props = { benefits: Benefit[] | null };

export default function BenefitsPreview({ benefits }: Props) {
  return benefits?.length ? (
    <ul className="mt-2 grid sm:grid-cols-2 sm:gap-x-7">
      {benefits.map((benefit) => {
        const area =
          benefit.level === BenefitLevel.NATIONAL
            ? '전국'
            : [benefit.sido, benefit.sigungu].filter(Boolean).join(' ');
        return (
          <li key={benefit.service_id} className="border-hub-line border-b">
            <Link
              href={`/benefits#benefit-${benefit.service_id}`}
              className="group grid h-full content-start justify-items-start gap-2 py-4 sm:py-5"
            >
              <span className="bg-hub-soft text-hub-accent rounded-md px-2 py-1 text-xs font-semibold">
                {BenefitCategoryLabel[benefit.category] ?? benefit.category}
              </span>
              <h3 className="text-lg leading-snug font-bold group-hover:underline">
                {benefit.name}
              </h3>
              {area && <p className="text-hub-muted text-sm">{area}</p>}
              {benefit.amount_text && (
                <p className="text-hub-ink line-clamp-2 text-sm font-medium">
                  {benefit.amount_text}
                </p>
              )}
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
