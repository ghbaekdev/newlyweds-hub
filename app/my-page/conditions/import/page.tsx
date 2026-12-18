import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import HouseholdConditionsView from '@/views/household-conditions/ui/HouseholdConditionsView';

import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import type { ConditionDraft } from '@/features/household-profiles/lib/conditionDraft';
import GuestConditionsImport from '@/features/household-profiles/ui/GuestConditionsImport';
import HouseholdProfileFormSkeleton from '@/features/household-profiles/ui/HouseholdProfileFormSkeleton';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getGuestConditions } from '@/entities/household-profiles/api/getGuestConditions';
import { getHouseholdConditionDraft } from '@/entities/household-profiles/api/getHouseholdConditionDraft';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';

import { getReturnPath } from '@/shared/lib/auth/returnPath';

export const metadata: Metadata = { title: '입력한 조건 저장', robots: { index: false } };

type Props = Pick<PageProps<'/my-page/conditions/import'>, 'searchParams'>;

export default function GuestConditionsImportPage({ searchParams }: Props) {
  return (
    <HouseholdConditionsView>
      <Suspense fallback={<HouseholdProfileFormSkeleton />}>
        <ImportContent searchParams={searchParams} />
      </Suspense>
    </HouseholdConditionsView>
  );
}

/** 로그인 전에 이 브라우저에 담아 둔 조건을 계정에 저장할지 본인에게 묻는다. */
async function ImportContent({ searchParams }: Props) {
  const [account, params] = await Promise.all([getCurrentAccount(), searchParams]);
  const next = getReturnPath(params.next);
  if (!account) redirect(next);
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);

  const guest = await getGuestConditions<ConditionDraft>();
  const saved = await Promise.all([
    getHouseholdProfile(account.id),
    getHouseholdConditionDraft<ConditionDraft>(account.id),
  ]).catch(() => undefined);
  if (!saved) {
    return (
      <p role="alert" className="py-10">
        저장한 조건을 불러오지 못했어요. 잠시 후 다시 열어 주세요.
      </p>
    );
  }
  const [profile, current] = saved;
  // 계정에 작성 중인 초안이 있으면 계정 것을 두므로 브라우저의 초안은 묻지 않는다.
  const draft =
    !guest.profile && !current.draft && guest.draft && Object.keys(guest.draft.patch).length
      ? guest.draft.patch
      : null;
  if (!guest.profile && !draft) redirect(next);

  return (
    <GuestConditionsImport
      guest={guest.profile}
      account={profile}
      draft={draft}
      next={next}
      resumePath="/my-page/conditions"
    />
  );
}
