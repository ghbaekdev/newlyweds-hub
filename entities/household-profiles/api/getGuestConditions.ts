import { cookies } from 'next/headers';
import 'server-only';

import {
  guestDraftCookie,
  guestProfileCookie,
  readGuestDraft,
  readGuestProfile,
} from '../lib/guestConditions';

/** 로그인하지 않은 사람이 이 브라우저에 담아 둔 조건과 초안 */
export async function getGuestConditions<T>() {
  const store = await cookies();
  return {
    profile: readGuestProfile(store.get(guestProfileCookie)?.value),
    ...readGuestDraft<T>(store.get(guestDraftCookie)?.value),
  };
}
