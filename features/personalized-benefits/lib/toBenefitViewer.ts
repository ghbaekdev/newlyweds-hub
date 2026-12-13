import { BenefitViewer } from '../model/benefitViewer.ts';

/**
 * 탈퇴 대기 → 비로그인 → 조건 있음 → 조건을 못 읽음(undefined) → 조건 없음(null) 순서로 정한다.
 */
export function toBenefitViewer(input: {
  signedIn: boolean;
  withdrawalPending: boolean;
  profile: unknown;
}): BenefitViewer {
  if (input.withdrawalPending) return BenefitViewer.UNAVAILABLE;
  if (!input.signedIn) return BenefitViewer.GUEST;
  if (input.profile) return BenefitViewer.READY;
  return input.profile === undefined ? BenefitViewer.PROFILE_ERROR : BenefitViewer.NEEDS_PROFILE;
}
