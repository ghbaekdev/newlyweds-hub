import { createClient } from '@supabase/supabase-js';
import 'server-only';

/** RLS를 우회하는 서버 키 클라이언트. 요청을 인증했거나, 로그인 없이 받는 값을 검증하고 횟수를 제한한 서버 코드에서만 쓴다. */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY가 필요합니다.');

  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
