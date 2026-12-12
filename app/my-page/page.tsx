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
import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { currentHousingDetail } from '@/entities/housing-notices/lib/currentHousingDetail';
import { housingApplicationStatus } from '@/entities/housing-notices/lib/housingApplicationPeriod';
import { indexHousingRecruitments } from '@/entities/housing-notices/lib/indexHousingRecruitments';
import { MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';
import { savedNoticeChanged } from '@/entities/saved-housing-notices/lib/savedNoticeChanged';

export default async function AccountPage() {
  const account = await getCurrentAccount();
  if (!account) redirect(loginPath());
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);

  const [profile, household, saved, catalog, draft, details] = await Promise.allSettled([
    getAccountProfile(account.id),
    getHouseholdProfile(account.id),
    getSavedHousingNotices(account.id),
    getMyhomeCatalog(true),
    getHouseholdConditionDraft<ConditionDraft>(account.id),
    getHousingDetails(),
  ]);

  const snapshot = catalog.status === 'fulfilled' ? catalog.value : undefined;
  const savedNotices = saved.status === 'fulfilled' ? saved.value : undefined;
  const now = savedNotices?.length ? await requestTime() : 0;
  const recruitments = indexHousingRecruitments(snapshot?.notices ?? []);
  const groups = new Map<string, NonNullable<typeof savedNotices>>();
  for (const notice of savedNotices ?? []) {
    const current = recruitments.get(notice.notice_slug);
    const key = current?.recruitmentId ?? current?.slug ?? notice.notice_slug;
    const group = groups.get(key) ?? [];
    group.push(notice);
    groups.set(key, group);
  }
  const rows = new Map(
    (details.status === 'fulfilled' ? details.value : []).map((row) => [row.notice_slug, row]),
  );
  const savedRows =
    savedNotices &&
    [...groups.values()].map(([notice, ...aliases]) => {
      const current = recruitments.get(notice.notice_slug);
      const verified = snapshot?.verificationUnavailable ? undefined : current;
      const correcting = current?.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING;
      const facts = verified && currentHousingDetail(verified, rows.get(verified.slug))?.facts;
      return {
        ...notice,
        official_url:
          current?.resolvedOfficialUrl ??
          current?.officialUrl ??
          [notice, ...aliases].find((item) => item.official_url)?.official_url,
        notice_slug: current?.slug ?? notice.notice_slug,
        title: current?.title ?? notice.title,
        location: current?.regions.join(', ') || notice.location,
        status:
          current?.pdfStatus === MyhomePdfStatus.CANCELLED
            ? '취소'
            : verified && !correcting
              ? housingApplicationStatus(verified, facts, now)
              : '확인 필요',
        correction: correcting
          ? '정정 내용 확인 중'
          : verified?.documentRevision
            ? '정정됨'
            : undefined,
        changed: [notice, ...aliases].some(({ official_snapshot }) =>
          savedNoticeChanged(official_snapshot, verified),
        ),
        detailHref: current ? `/housing/${current.slug}` : undefined,
      };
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
