'use server';

import { redirect } from 'next/navigation';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { parseHousingBudget } from '@/entities/housing-notices/lib/matchHousingRoutes';

import { housingSearchParams } from '../lib/housingSearchParams';
import { writeHousingBudgetSession } from './housingBudgetSession';

export async function applyHousingBudget(form: FormData) {
  const account = await getCurrentAccount();
  if (!account) redirect('/housing');
  const params = housingSearchParams(new URLSearchParams(String(form.get('returnQuery') ?? '')));
  const budget = {
    deposit: String(form.get('deposit') ?? ''),
    monthlyRent: String(form.get('monthlyRent') ?? ''),
  };
  if (form.get('intent') === 'clear') {
    await writeHousingBudgetSession(account.id);
  } else if (parseHousingBudget(budget).invalid) {
    params.set('budgetError', '1');
  } else {
    await writeHousingBudgetSession(account.id, budget);
  }
  redirect(params.size ? `/housing?${params}` : '/housing');
}
