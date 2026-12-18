import { cookies } from 'next/headers';
import 'server-only';

import { guestDraftCookie, guestProfileCookie } from '../lib/guestConditions';

/** 이 브라우저에 담아 둔 조건과 초안을 지운다. 서버 액션에서만 부른다. */
export async function clearGuestConditions() {
  const store = await cookies();
  store.delete(guestProfileCookie);
  store.delete(guestDraftCookie);
}
