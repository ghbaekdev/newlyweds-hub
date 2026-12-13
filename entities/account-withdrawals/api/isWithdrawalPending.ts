import 'server-only';

import type { createAuthClient } from '@/shared/lib/supabase/createAuthClient';
import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

/**
 * 탈퇴 대기 중인 계정인지. 기본은 요청 쿠키의 세션으로 묻는다.
 * 로그인 콜백처럼 방금 세션을 받은 응답용 클라이언트가 있으면 그 클라이언트로 묻는다.
 */
export async function isWithdrawalPending(
  client?: ReturnType<typeof createAuthClient>,
): Promise<boolean> {
  const supabase = client === undefined ? await getRequestAuthClient() : client;
  const result = await supabase?.rpc('is_account_withdrawal_pending');
  return !result?.error && result?.data === true;
}
