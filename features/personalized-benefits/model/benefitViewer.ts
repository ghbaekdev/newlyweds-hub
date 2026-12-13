/** 공고 상세의 혜택 영역을 보는 사람의 상태 */
export const BenefitViewer = {
  GUEST: 'guest',
  NEEDS_PROFILE: 'needs-profile',
  PROFILE_ERROR: 'profile-error',
  READY: 'ready',
  UNAVAILABLE: 'unavailable',
} as const;
export type BenefitViewer = (typeof BenefitViewer)[keyof typeof BenefitViewer];

/** 맞춤 혜택 화면을 보는 계정의 상태 */
export const BenefitAccountState = {
  GUEST: 'guest',
  ACTIVE: 'active',
  UNAVAILABLE: 'unavailable',
} as const;
export type BenefitAccountState = (typeof BenefitAccountState)[keyof typeof BenefitAccountState];
