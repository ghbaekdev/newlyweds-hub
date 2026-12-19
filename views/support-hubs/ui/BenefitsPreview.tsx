import Link from 'next/link';

import { type Benefit, BenefitCategoryLabel, BenefitLevel } from '@/entities/benefits/model/types';

type Props = { benefits: Benefit[] | null };

/** 좁은 화면에서는 혜택마다 작은 카드 두 칸으로, 넓은 화면에서는 한 카드 안의 줄로 놓인다. */
export default function BenefitsPreview({ benefits }: Props) {
  return benefits?.length ? (
    <ul className="grid grid-cols-2 gap-3 sm:block">
      {benefits.map((benefit) => {
        const area =
          benefit.level === BenefitLevel.NATIONAL
            ? '전국'
            : [benefit.sido, benefit.sigungu].filter(Boolean).join(' ');
        return (
          <li key={benefit.service_id} className="min-w-0">
            <Link
              href={`/benefits#benefit-${benefit.service_id}`}
              className="sm:hover:bg-hub-card-hover flex h-full min-h-27 flex-col gap-2 rounded-[1.25rem] bg-white px-4 py-4.5 focus-visible:-outline-offset-2 motion-safe:transition-colors sm:min-h-0 sm:gap-1.5 sm:rounded-2xl sm:bg-transparent sm:px-5 sm:py-3.5"
            >
              <span className="text-hub-blue-ink text-[0.8125rem] font-bold">
                {[BenefitCategoryLabel[benefit.category] ?? benefit.category, area]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <h3 className="text-[0.9375rem] leading-snug font-semibold sm:text-base">
                {benefit.name}
              </h3>
              {benefit.amount_text && (
                <p className="text-hub-subtle line-clamp-2 text-sm max-sm:hidden">
                  {benefit.amount_text}
                </p>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="text-hub-muted px-1 py-4 text-sm sm:px-5">
      {benefits ? '표시할 지원 혜택이 없습니다.' : '지원 혜택 요약을 불러오지 못했습니다.'}
    </p>
  );
}
