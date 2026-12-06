import { redirect } from 'next/navigation';
import { connection } from 'next/server';

import MyPageView from '@/views/my-pages/ui/MyPageView';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import type { ConditionDraft } from '@/features/household-profiles/lib/conditionDraft';

import { getAccountProfile } from '@/entities/account-profiles/api/getAccountProfile';
import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdConditionDraft } from '@/entities/household-profiles/api/getHouseholdConditionDraft';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getMyhomeNoticeDetails } from '@/entities/housing-notices/api/getMyhomeNoticeDetails';
import { getApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import { indexHousingRecruitments } from '@/entities/housing-notices/lib/indexHousingRecruitments';
import { myhomePdfLabels, MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';

export default async function AccountPage() {
  const account = await getCurrentAccount();
  if (!account) redirect(loginPath());
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);

  const [profile, household, saved, catalog, draft] = await Promise.allSettled([
    getAccountProfile(account.id),
    getHouseholdProfile(account.id),
    getSavedHousingNotices(account.id),
    getMyhomeCatalog(true),
    getHouseholdConditionDraft<ConditionDraft>(account.id),
  ]);

  const snapshot = catalog.status === 'fulfilled' ? catalog.value : undefined;
  const savedNotices = saved.status === 'fulfilled' ? saved.value : undefined;
  const now = savedNotices?.length ? await requestTime() : 0;
  const recruitments = indexHousingRecruitments(snapshot?.notices ?? []);
  const seen = new Set<string>();
  const savedRows = savedNotices?.flatMap((notice) => {
    const current = recruitments.get(notice.notice_slug);
    const slug = current?.slug ?? notice.notice_slug;
    if (seen.has(slug)) return [];
    seen.add(slug);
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
    return [
      {
        ...notice,
        notice_slug: slug,
        title: current?.title ?? sample?.title ?? notice.title,
        location: current?.regions.join(', ') || notice.location,
        status,
        hasDetail: Boolean(current || sample),
      },
    ];
  });

  return (
    <MyPageView
      draftVersion={
        draft.status === 'fulfilled' ? draft.value.draft && draft.value.version : undefined
      }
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
