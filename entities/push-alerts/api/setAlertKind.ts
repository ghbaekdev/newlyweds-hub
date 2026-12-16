import 'server-only';

import { koreanToday } from '@/shared/lib/koreanToday';
import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import { AlertKind } from '../model/types';

export async function setAlertKind(userId: string, kind: AlertKind, enabled: boolean) {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('알림 설정을 바꿀 수 없어요.');
  const { error } = await client
    .from('alert_settings')
    .update({
      [kind]: enabled,
      // 꺼 둔 동안 올라온 공고가 한꺼번에 가지 않게 켠 날부터 센다.
      ...(kind === AlertKind.MATCHES && enabled
        ? { matches_enabled_on: koreanToday(Date.now()) }
        : {}),
    })
    .eq('user_id', userId)
    // 이미 같은 값이면 켠 날도 그대로 둔다.
    .neq(kind, enabled);
  if (error) throw new Error('알림 설정을 바꿀 수 없어요.');
}
