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
import { readPublishedHousingDetail } from '@/entities/housing-notices/api/readPublishedHousingDetail';
import { getApplicationStatus } from '@/entities/housing-notices/lib/getApplicationStatus';
import { getReviewedHousingRoutes } from '@/entities/housing-notices/lib/getReviewedHousingRoutes';
import { indexHousingRecruitments } from '@/entities/housing-notices/lib/indexHousingRecruitments';
import { resolveCorrectedHousingSelection } from '@/entities/housing-notices/lib/resolveCorrectedHousingSelection';
import { MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';
import { compareSavedHousing } from '@/entities/saved-housing-notices/lib/compareSavedHousing';
import { housingNoticeSnapshot } from '@/entities/saved-housing-notices/lib/housingNoticeSnapshot';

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
  const groups = new Map<string, NonNullable<typeof savedNotices>>();
  for (const notice of savedNotices ?? []) {
    const current = recruitments.get(notice.notice_slug);
    const key = current?.recruitmentId ?? current?.slug ?? notice.notice_slug;
    const group = groups.get(key) ?? [];
    group.push(notice);
    groups.set(key, group);
  }
  const savedRows =
    savedNotices &&
    (await Promise.all(
      [...groups.values()].map(async ([notice, ...aliases]) => {
        const current = recruitments.get(notice.notice_slug);
        const slug = current?.slug ?? notice.notice_slug;
        const sample =
          snapshot === null
            ? getMyhomeNoticeDetails().find((item) => item.slug === notice.notice_slug)
            : undefined;
        const lastPeriod = sample?.applicationPeriods.at(-1);
        const verified = snapshot?.verificationUnavailable ? undefined : current;
        const baseline = [...aliases, notice]
          .reverse()
          .find((row) => row.official_snapshot)?.official_snapshot;
        const reviewed = getReviewedHousingRoutes(verified, undefined);
        const stored = baseline?.selection;
        const route =
          stored?.version === reviewed?.version
            ? reviewed?.routes.find(({ id }) => id === stored?.route)
            : undefined;
        const selection =
          stored &&
          route &&
          (!stored.option || route.options.some(({ id }) => id === stored.option))
            ? stored
            : undefined;
        const period = route?.period ?? lastPeriod;
        const status =
          current?.pdfStatus === MyhomePdfStatus.CANCELLED
            ? '취소'
            : period
              ? getApplicationStatus(
                  {
                    startsOn: period.opensOn,
                    endsOn: period.closesOn,
                    opensAt: period.opensAt,
                    closesAt: period.closesAt,
                  },
                  now,
                )
              : verified && verified.pdfStatus !== MyhomePdfStatus.CORRECTION_PENDING
                ? getApplicationStatus(
                    { startsOn: verified.startsOn, endsOn: verified.endsOn },
                    now,
                  )
                : '확인 필요';
        const changedDocument =
          verified?.documentRevision && baseline && verified.documentRevision !== baseline.revision;
        const published = changedDocument
          ? await readPublishedHousingDetail(verified).catch(() => undefined)
          : undefined;
        const correction =
          current?.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING ||
          (changedDocument && verified?.documentRevision && !published)
            ? '정정 내용 확인 중'
            : verified?.documentRevision
              ? '정정됨'
              : undefined;
        const linkedSelection =
          selection ??
          (stored && resolveCorrectedHousingSelection(published, stored) ? stored : undefined);
        const params = linkedSelection
          ? new URLSearchParams({
              conditions: 'on',
              route: linkedSelection.route,
              version: linkedSelection.version,
            })
          : undefined;
        if (linkedSelection?.option) params?.set('option', linkedSelection.option);
        return {
          ...notice,
          official_url:
            current?.resolvedOfficialUrl ??
            current?.officialUrl ??
            sample?.source.supplierNoticeUrl ??
            [notice, ...aliases].find((item) => item.official_url)?.official_url,
          notice_slug: slug,
          title: current?.title ?? sample?.title ?? notice.title,
          location: current?.regions.join(', ') || notice.location,
          status,
          correction,
          changes: published
            ? compareSavedHousing(
                baseline,
                housingNoticeSnapshot(verified, published, baseline?.selection),
              )
            : [],
          detailHref:
            current || sample
              ? `/housing/${slug}${params ? `?${params}#housing-match` : ''}`
              : undefined,
        };
      }),
    ));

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
