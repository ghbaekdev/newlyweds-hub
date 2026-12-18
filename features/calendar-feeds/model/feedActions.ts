'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getCalendarFeedToken } from '@/entities/calendar-feeds/api/getCalendarFeedToken';
import { issueCalendarFeedToken } from '@/entities/calendar-feeds/api/issueCalendarFeedToken';
import { removeCalendarFeed } from '@/entities/calendar-feeds/api/removeCalendarFeed';

const SIGN_IN_AGAIN = '다시 로그인해 주세요.';

/** 캘린더 주소를 만든다. 이미 있으면 그대로 둔다. 성공하면 빈 문자열, 아니면 보여줄 문구 */
export async function connectCalendarFeed(): Promise<string> {
  try {
    const account = await getCurrentAccount();
    if (!account) return SIGN_IN_AGAIN;
    if (!(await getCalendarFeedToken(account.id))) await issueCalendarFeedToken(account.id);
  } catch {
    return '캘린더를 연결하지 못했어요. 다시 시도해 주세요.';
  }
  revalidatePath('/my-page');
  return '';
}

/** 주소를 새로 만들어 예전 주소를 쓸 수 없게 한다. */
export async function reissueCalendarFeed(): Promise<string> {
  try {
    const account = await getCurrentAccount();
    if (!account) return SIGN_IN_AGAIN;
    await issueCalendarFeedToken(account.id);
  } catch {
    return '주소를 다시 만들지 못했어요. 다시 시도해 주세요.';
  }
  revalidatePath('/my-page');
  return '';
}

export async function disconnectCalendarFeed(): Promise<string> {
  try {
    const account = await getCurrentAccount();
    if (!account) return SIGN_IN_AGAIN;
    await removeCalendarFeed(account.id);
  } catch {
    return '연결을 끊지 못했어요. 다시 시도해 주세요.';
  }
  revalidatePath('/my-page');
  return '';
}
