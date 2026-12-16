import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

import type { AlertKind, AlertTarget } from '../model/types';

/** 어느 기기에도 닿지 않은 알림의 기록을 지워 다음 실행이 다시 보내게 한다. */
export async function releaseAlerts(userId: string, kind: AlertKind, items: AlertTarget[]) {
  const client = createAdminClient();
  const results = await Promise.all(
    items.map(({ key, targetOn }) =>
      client
        .from('alert_deliveries')
        .delete()
        .eq('user_id', userId)
        .eq('kind', kind)
        .eq('notice_slug', key)
        .eq('target_on', targetOn),
    ),
  );
  const failed = results.find(({ error }) => error)?.error;
  if (failed) throw new Error(`발송 기록 삭제 실패: ${failed.message}`);
}
