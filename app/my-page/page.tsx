import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import MyPageView from '@/views/my-pages/ui/MyPageView';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import { summarizeHousingEligibility } from '@/features/housing-eligibility/lib/summarizeHousingEligibility';

import { getAccountProfile } from '@/entities/account-profiles/api/getAccountProfile';
import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getMyhomeNoticeDetails } from '@/entities/housing-notices/api/getMyhomeNoticeDetails';
import { getApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import { myhomePdfLabels, MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

export default function AccountPage() {
  return (
    <Suspense fallback={<main className="hub-page" aria-busy="true" />}>
      <AccountContent />
    </Suspense>
  );
}

async function AccountContent() {
  const account = await getCurrentAccount();
  if (!account) redirect(loginPath());
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);

  const [profile, household, saved, catalog] = await Promise.allSettled([
    getAccountProfile(account.id),
    getHouseholdProfile(account.id),
    getSavedHousingNotices(account.id),
    getMyhomeCatalog(),
  ]);

  const snapshot = catalog.status === 'fulfilled' ? catalog.value : undefined;
  const savedNotices = saved.status === 'fulfilled' ? saved.value : undefined;
  const now = savedNotices?.length ? await requestTime() : 0;
  const savedRows = savedNotices?.map((notice) => {
    const current = snapshot?.notices.find((item) => item.slug === notice.notice_slug);
    const sample =
      snapshot === null
        ? getMyhomeNoticeDetails().find((item) => item.slug === notice.notice_slug)
        : undefined;
    const eligibility = summarizeHousingEligibility(
      notice.notice_slug,
      snapshot?.verificationUnavailable ? undefined : current,
      household.status === 'fulfilled' ? household.value : null,
      now,
    );
    const lastPeriod = sample?.applicationPeriods.at(-1);
    const status =
      current?.pdfStatus === MyhomePdfStatus.CANCELLED ||
      current?.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING
        ? myhomePdfLabels[current.pdfStatus]
        : current
          ? getApplicationStatus({ startsOn: current.startsOn, endsOn: current.endsOn }, now)
          : lastPeriod
            ? getApplicationStatus(
                {
                  startsOn: lastPeriod.opensOn,
                  endsOn: lastPeriod.closesOn,
                  opensAt: lastPeriod.opensAt,
                  closesAt: lastPeriod.closesAt,
                },
                now,
              )
            : '현재 상태 확인 불가';
    return {
      ...notice,
      title: current?.title ?? sample?.title ?? notice.title,
      location: current?.regions.join(', ') || notice.location,
      status,
      eligibilityLabel: eligibility.label,
      hasDetail: Boolean(current || sample),
    };
  });

  return (
    <MyPageView
      displayName={
        profile.status === 'fulfilled' ? (profile.value?.display_name ?? null) : undefined
      }
      saved={savedRows}
      household={household.status === 'fulfilled' ? household.value : undefined}
    />
  );
}

async function requestTime() {
  await connection();
  return Date.now();
}
