import { createClient } from '@supabase/supabase-js';

export function createPublicationClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Supabase URL과 적재용 키가 필요합니다.');
  return createClient(url, key, { auth: { persistSession: false } });
}
