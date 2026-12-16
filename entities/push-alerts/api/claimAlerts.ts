import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { AlertKind, AlertTarget } from '../model/types';

/** 보내기 전에 발송 기록을 넣는다. 이미 있던 공고는 빼고 새로 들어간 것만 돌려준다. */
export async function claimAlerts(
  userId: string,
  kind: AlertKind,
  items: AlertTarget[],
): Promise<AlertTarget[]> {
  const { data, error } = await createAdminClient()
    .from('alert_deliveries')
    .upsert(
      items.map(({ key, targetOn }) => ({
        user_id: userId,
        notice_slug: key,
        kind,
        target_on: targetOn,
      })),
      { onConflict: 'user_id,notice_slug,kind,target_on', ignoreDuplicates: true },
    )
    .select('notice_slug, target_on')
    .returns<{ notice_slug: string; target_on: string }[]>();
  if (error) throw new Error(`발송 기록 저장 실패: ${error.message}`);
  return data.map(({ notice_slug, target_on }) => ({ key: notice_slug, targetOn: target_on }));
}
