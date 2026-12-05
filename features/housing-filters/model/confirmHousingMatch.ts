'use server';

import { redirect } from 'next/navigation';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeNotice } from '@/entities/housing-notices/api/getMyhomeNotice';
import { getReviewedHousingRoutes } from '@/entities/housing-notices/lib/getReviewedHousingRoutes';

import { housingSearchParams } from '../lib/housingSearchParams';
import { saveHousingMatchAnswers } from './housingMatchAnswers';

export async function confirmHousingMatch(slug: string, formData: FormData) {
  if (!/^rent-[\da-z-]+$/.test(slug)) redirect('/housing');

  const account = await getCurrentAccount();
  if (!account) redirect('/housing');

  const [result, profile] = await Promise.all([
    getMyhomeNotice(slug),
    getHouseholdProfile(account.id),
  ]);
  const route = `/housing/${slug}`;
  const query = housingSearchParams(new URLSearchParams(String(formData.get('returnQuery') ?? '')));
  const destination = `${route}${query.size ? `?${query}` : ''}#housing-match`;
  const reviewed = getReviewedHousingRoutes(result?.current, profile);
  if (!profile || !reviewed || formData.get('matchVersion') !== reviewed.version)
    redirect(destination);

  const fields = new Set(
    reviewed.routes.flatMap(({ conditions }) => conditions.map(({ key }) => key)),
  );
  const answers: Record<string, string> = { matchVersion: reviewed.version };
  for (const key of ['matchProfile', 'profileIncome', ...fields]) {
    const value = formData.get(key);
    if (value === 'yes' || value === 'no') answers[key] = value;
  }
  await saveHousingMatchAnswers(slug, account.id, profile, answers);
  redirect(destination);
}
