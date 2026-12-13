import type { BenefitCategory } from '@/entities/benefits/model/types';

import { BenefitAudience } from '../../../entities/benefits/model/types.ts';

/** 혼인 상태 필터 */
export const MarriageFilter = {
  ANY: 'any',
  PROSPECTIVE: 'prospective',
  MARRIED: 'married',
} as const;
export type MarriageFilter = (typeof MarriageFilter)[keyof typeof MarriageFilter];

/** 대상 선택지. ALL은 청년·신혼부부를 함께 본다는 뜻이다. */
export const AudienceChoice = { ALL: 'all', ...BenefitAudience } as const;
export type AudienceChoice = (typeof AudienceChoice)[keyof typeof AudienceChoice];

/** 빈 문자열은 고르지 않았다는 뜻이다. */
export type BenefitFilters = {
  /** null이면 대상 전체 */
  audience: BenefitAudience | null;
  sido: string;
  sigungu: string;
  status: MarriageFilter;
  /** 혼인 경과 년수 입력값 */
  years: string;
  /** 나이 입력값 */
  age: string;
  ownsHome: boolean;
  includeBroad: boolean;
  hideStale: boolean;
  categories: Set<BenefitCategory>;
};
