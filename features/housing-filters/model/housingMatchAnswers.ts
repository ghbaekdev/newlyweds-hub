import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import 'server-only';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

function profileKey(accountId: string, profile: HouseholdProfile) {
  return createHash('sha256')
    .update(JSON.stringify([accountId, profile]))
    .digest('hex');
}

export async function getHousingMatchAnswers(accountId: string, profile: HouseholdProfile) {
  const store = await cookies();
  const key = profileKey(accountId, profile);
  return (slug: string): Record<string, string | undefined> => {
    const raw = store.get(`housing-match-${slug}`)?.value;
    if (!raw) return {};
    try {
      const { profile: savedKey, answers } = JSON.parse(raw);
      return savedKey === key && answers && typeof answers === 'object' ? answers : {};
    } catch {
      return {};
    }
  };
}

export async function saveHousingMatchAnswers(
  slug: string,
  accountId: string,
  profile: HouseholdProfile,
  answers: Record<string, string>,
) {
  const store = await cookies();
  store.set(
    `housing-match-${slug}`,
    JSON.stringify({ profile: profileKey(accountId, profile), answers }),
    {
      path: '/housing',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    },
  );
}
