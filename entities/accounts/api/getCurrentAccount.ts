import { connection } from 'next/server';
import { cache } from 'react';
import 'server-only';

import { getRequestAuthClient } from '@/shared/lib/supabase/getRequestAuthClient';

import { toAccount } from '../lib/toAccount';

export const getCurrentAccount = cache(async function getCurrentAccount() {
  // Supabase checks token expiry at request time.
  await connection();
  const supabase = await getRequestAuthClient();
  const result = await supabase?.auth.getUser();
  return result?.error ? null : toAccount(result?.data.user);
});
