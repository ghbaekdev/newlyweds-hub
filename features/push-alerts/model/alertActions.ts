'use server';

import { revalidatePath } from 'next/cache';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getAlertSettings } from '@/entities/push-alerts/api/getAlertSettings';
import { registerPushSubscription } from '@/entities/push-alerts/api/registerPushSubscription';
import { setAlertKind } from '@/entities/push-alerts/api/setAlertKind';
import { parsePushSubscription } from '@/entities/push-alerts/lib/parsePushSubscription';
import { AlertKind } from '@/entities/push-alerts/model/types';

const SIGN_IN_AGAIN = '다시 로그인해 주세요.';

/** 이 브라우저를 알림 기기로 등록한다. 성공하면 빈 문자열, 아니면 보여줄 문구 */
export async function enableAlerts(subscription: unknown): Promise<string> {
  const device = parsePushSubscription(subscription);
  if (!device) return '이 브라우저에서는 알림을 켤 수 없어요.';
  try {
    if (!(await getCurrentAccount())) return SIGN_IN_AGAIN;
    await registerPushSubscription(device);
  } catch {
    return '알림을 켜지 못했어요. 다시 시도해 주세요.';
  }
  revalidatePath('/my-page');
  return '';
}

export async function changeAlertKind(kind: AlertKind, enabled: boolean): Promise<string> {
  if (!Object.values(AlertKind).includes(kind) || typeof enabled !== 'boolean')
    return '요청을 확인할 수 없어요.';
  try {
    const account = await getCurrentAccount();
    if (!account) return SIGN_IN_AGAIN;
    await setAlertKind(account.id, kind, enabled);
  } catch {
    return '알림 설정을 바꾸지 못했어요. 다시 시도해 주세요.';
  }
  revalidatePath('/my-page');
  return '';
}

/** 알림을 켠 적이 없는 사람에게만 권한다. 권하지 않을 때는 null */
export async function getAlertOffer(): Promise<{ publicKey: string | null } | null> {
  try {
    const account = await getCurrentAccount();
    if (!account || (await getAlertSettings(account.id))) return null;
    return { publicKey: process.env.VAPID_PUBLIC_KEY ?? null };
  } catch {
    return null;
  }
}
