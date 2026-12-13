import type { HouseholdProfile } from '../model/types';
import { MarriageStatus } from '../model/types.ts';

/** 예비부부나 기혼이면 배우자(예정자)가 있다. 신혼부부 공고·배우자 질문을 정할 때 쓴다. */
export function hasPartner(status: HouseholdProfile['marriage_status'] | null | undefined) {
  return status === MarriageStatus.MARRIED || status === MarriageStatus.PROSPECTIVE;
}
