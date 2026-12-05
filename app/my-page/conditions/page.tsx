import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import HouseholdProfileForm from '@/features/household-profiles/ui/HouseholdProfileForm';
import { housingSearchParams } from '@/features/housing-filters/lib/housingSearchParams';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';

export const metadata: Metadata = { title: '내 조건 입력', robots: { index: false } };

type Props = Pick<PageProps<'/my-page/conditions'>, 'searchParams'>;

export default function ConditionsPage({ searchParams }: Props) {
  return (
    <main className="conditions-onboarding hub-page bg-white!">
      <div className="mx-auto w-full max-w-xl px-5 py-7 sm:px-8 sm:py-12">
        <div className="mb-6 flex items-center justify-between gap-3">
          <p className="text-hub-accent font-bold">내 조건</p>
          <Link
            href="/my-page#household-conditions"
            className="text-hub-muted flex min-h-11 items-center text-sm underline underline-offset-4"
          >
            마이페이지로
          </Link>
        </div>
        <Suspense fallback={<p role="status">저장한 조건을 불러오는 중이에요.</p>}>
          <ConditionsContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function ConditionsContent({ searchParams }: Props) {
  const [account, params] = await Promise.all([getCurrentAccount(), searchParams]);
  const filters = housingSearchParams({
    get: (key) => (typeof params[key] === 'string' ? params[key] : null),
  });
  filters.delete('conditions');
  const search = filters.size ? `?${filters}` : '';
  if (!account) redirect(loginPath(`/my-page/conditions${search}`));
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);
  const profile = await getHouseholdProfile(account.id).catch(() => undefined);
  if (profile === undefined) {
    return <p role="alert">저장한 조건을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>;
  }
  return <HouseholdProfileForm profile={profile} afterSave={`/housing${search}#my-conditions`} />;
}
