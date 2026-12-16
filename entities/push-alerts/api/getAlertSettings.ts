import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import type { AlertSettings } from '../model/types';

/** 알림을 켠 적이 없으면 null */
export async function getAlertSettings(userId: string): Promise<AlertSettings | null> {
  const client = await getRequestAuthClient();
  if (!client) throw new Error('알림 설정을 조회할 수 없어요.');
  const { data, error } = await client
    .from('alert_settings')
    .select('opens, closes, winners, matches, matches_enabled_on')
    .eq('user_id', userId)
    .maybeSingle<AlertSettings>();
  if (error) throw new Error('알림 설정을 조회할 수 없어요.');
  return data;
}
