import 'server-only';

import { getGuestConditions } from './getGuestConditions';
import { getHouseholdProfile } from './getHouseholdProfile';

/** 로그인했으면 계정에 저장한 조건, 아니면 이 브라우저에 담아 둔 조건 */
export async function getViewerHouseholdProfile(accountId: string | undefined) {
  if (accountId) return getHouseholdProfile(accountId);
  return (await getGuestConditions()).profile;
}
