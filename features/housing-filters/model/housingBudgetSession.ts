import { cookies } from 'next/headers';
import 'server-only';

const cookieName = 'housing-budget';
const options = {
  path: '/housing',
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
} as const;

export async function readHousingBudgetSession(
  accountId: string | undefined,
  query: Record<string, string | string[] | undefined>,
) {
  if (query.deposit !== undefined || query.monthlyRent !== undefined || !accountId) return query;
  const raw = (await cookies()).get(cookieName)?.value;
  if (!raw) return query;
  try {
    const data = JSON.parse(raw) as { accountId?: string; deposit?: string; monthlyRent?: string };
    return data.accountId === accountId
      ? { ...query, deposit: data.deposit, monthlyRent: data.monthlyRent }
      : query;
  } catch {
    return query;
  }
}

export async function writeHousingBudgetSession(
  accountId: string,
  budget?: { deposit: string; monthlyRent: string },
) {
  const store = await cookies();
  store.set(cookieName, budget ? JSON.stringify({ accountId, ...budget }) : '', {
    ...options,
    ...(budget ? {} : { maxAge: 0 }),
  });
}
