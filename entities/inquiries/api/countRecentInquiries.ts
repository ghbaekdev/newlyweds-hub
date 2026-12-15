import 'server-only';

import { createAdminClient } from '@/shared/lib/supabase/createAdminClient';

const HOUR_MS = 60 * 60 * 1000;

/** 최근 1시간에 들어온 문의 수. 이메일을 주면 그 이메일로 보낸 것만 센다. */
export async function countRecentInquiries(email?: string) {
  let query = createAdminClient()
    .from('inquiries')
    .select('id', { count: 'exact' })
    .gte('created_at', new Date(Date.now() - HOUR_MS).toISOString())
    .limit(1);
  if (email) query = query.eq('email', email);
  const { count, error } = await query;
  if (error || count === null) throw new Error(`Supabase inquiries count: ${error?.code}`);
  return count;
}
