'use server';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getGuestConditions } from '@/entities/household-profiles/api/getGuestConditions';

/** 조건 입력을 권할 사람인지. 로그인하지 않았고 이 브라우저에 조건도 초안도 담은 적이 없어야 한다. */
export async function getConditionsInvite(): Promise<boolean> {
  if (await getCurrentAccount()) return false;
  const { profile, version } = await getGuestConditions();
  return profile === null && version === null;
}
