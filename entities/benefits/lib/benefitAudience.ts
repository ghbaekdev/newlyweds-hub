import type { Benefit } from '../model/types';
import { BenefitAudience, BenefitRelevance } from '../model/types.ts';

type AudienceRow = Pick<Benefit, 'relevance' | 'youth_relevance'>;

const RANK: Record<BenefitRelevance, number> = {
  [BenefitRelevance.CORE]: 3,
  [BenefitRelevance.INCLUDES]: 2,
  [BenefitRelevance.INCIDENTAL]: 1,
};

/** 대상별 관련도. audience가 null이면 두 대상 중 더 높은 쪽. 키가 없는(기존) 행은 null로 본다. */
export function audienceRelevance(
  benefit: AudienceRow,
  audience: BenefitAudience | null,
): BenefitRelevance | null {
  const newlywed = benefit.relevance ?? null;
  const youth = benefit.youth_relevance ?? null;
  if (audience === BenefitAudience.NEWLYWED) return newlywed;
  if (audience === BenefitAudience.YOUTH) return youth;
  if (newlywed === null || youth === null) return newlywed ?? youth;
  return RANK[newlywed] >= RANK[youth] ? newlywed : youth;
}

export function isForAudience(benefit: AudienceRow, audience: BenefitAudience): boolean {
  const relevance = audienceRelevance(benefit, audience);
  return relevance === BenefitRelevance.CORE || relevance === BenefitRelevance.INCLUDES;
}

/** 신혼 전용(core)이고 청년 대상은 아닌 사업 */
export function isNewlywedOnly(benefit: AudienceRow): boolean {
  return (
    benefit.relevance === BenefitRelevance.CORE && !isForAudience(benefit, BenefitAudience.YOUTH)
  );
}
