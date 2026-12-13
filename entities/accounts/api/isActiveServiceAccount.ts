import 'server-only';

import type { createAuthClient } from '@/shared/lib/supabase/createAuthClient';

/** 서비스를 쓸 수 있는 계정인지. 묻지 못하면 false */
export async function isActiveServiceAccount(
  client: ReturnType<typeof createAuthClient>,
): Promise<boolean> {
  const result = await client?.rpc('is_active_service_account');
  return !result?.error && result?.data === true;
}
