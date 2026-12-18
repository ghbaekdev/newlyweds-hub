import { cookies } from 'next/headers';
import 'server-only';

import {
  encodeGuestValue,
  guestCookieMaxAge,
  guestDraftCookie,
  guestProfileCookie,
  toGuestProfile,
} from '../lib/guestConditions';
import type { HouseholdProfile } from '../model/types';

/**
 * 로그인하지 않은 사람의 초안과 적용한 조건을 이 브라우저의 쿠키에 쓴다. 서버 액션에서만 부른다.
 * `profile`이 null이면 적용한 조건은 그대로 둔다.
 */
export async function writeGuestConditions(
  requestId: string,
  draft: object | null,
  profile: HouseholdProfile | null,
) {
  const checked = profile && toGuestProfile(profile);
  if (profile && !checked) return 'invalid' as const;
  const draftValue = encodeGuestValue({ version: requestId, draft });
  const profileValue = checked ? encodeGuestValue(checked) : undefined;
  if (draftValue === null || profileValue === null) return 'too_large' as const;

  const store = await cookies();
  const options = {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: guestCookieMaxAge,
  } as const;
  store.set(guestDraftCookie, draftValue, options);
  if (profileValue) store.set(guestProfileCookie, profileValue, options);
  return 'saved' as const;
}
