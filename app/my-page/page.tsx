import { redirect } from 'next/navigation';
import { connection } from 'next/server';

import MyPageView from '@/views/my-pages/ui/MyPageView';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import { housingSearchParams } from '@/features/housing-filters/lib/housingSearchParams';

import { getAccountProfile } from '@/entities/account-profiles/api/getAccountProfile';
import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getMyhomeNoticeDetails } from '@/entities/housing-notices/api/getMyhomeNoticeDetails';
import { getApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import { myhomePdfLabels, MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

export default function AccountPage({ searchParams }: PageProps<'/my-page'>) {
  return <AccountContent searchParams={searchParams} />;
}

async function AccountContent({ searchParams }: Pick<PageProps<'/my-page'>, 'searchParams'>) {
  const [account, params] = await Promise.all([getCurrentAccount(), searchParams]);
  const housingParams = housingSearchParams({
    get: (key) => (typeof params[key] === 'string' ? params[key] : null),
  });
  housingParams.delete('conditions');
  const search = housingParams.size ? `?${housingParams}` : '';
  if (!account) redirect(loginPath(search ? `/my-page${search}#household-conditions` : undefined));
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
      hasDetail: Boolean(current || sample),
    };
  });

  return (
    <MyPageView
      conditionsHref={`/my-page/conditions${search}`}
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
