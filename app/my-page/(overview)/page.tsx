import { redirect } from 'next/navigation';
import { connection } from 'next/server';

import MyPageView from '@/views/my-pages/ui/MyPageView';

import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import type { ConditionDraft } from '@/features/household-profiles/lib/conditionDraft';
import AlertSettingsPanel from '@/features/push-alerts/ui/AlertSettingsPanel';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdConditionDraft } from '@/entities/household-profiles/api/getHouseholdConditionDraft';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getHousingDetails } from '@/entities/housing-notices/api/getHousingDetails';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { getAlertSettings } from '@/entities/push-alerts/api/getAlertSettings';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';
import { getSavedHousingNotices } from '@/entities/saved-housing-notices/api/getSavedHousingNotices';
import { toSavedNoticeRows } from '@/entities/saved-housing-notices/lib/toSavedNoticeRows';

import { loginPath } from '@/shared/lib/auth/loginPath';

export default async function AccountPage() {
  const account = await getCurrentAccount();
  if (!account) redirect(loginPath());
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);

  const [household, saved, catalog, draft, details, sales, alerts] = await Promise.allSettled([
    getHouseholdProfile(account.id),
    getSavedHousingNotices(account.id),
    getMyhomeCatalog(),
    getHouseholdConditionDraft<ConditionDraft>(account.id),
    getHousingDetails(),
    getSaleSnapshot(),
    getAlertSettings(account.id),
  ]);

  const snapshot = catalog.status === 'fulfilled' ? catalog.value : undefined;
  const savedNotices = saved.status === 'fulfilled' ? saved.value : undefined;
  const now = savedNotices?.length ? await requestTime() : 0;
  const savedRows =
    savedNotices &&
    toSavedNoticeRows(
      savedNotices,
      snapshot,
      details.status === 'fulfilled' ? details.value : [],
      now,
      sales.status === 'fulfilled' ? sales.value : undefined,
    );

  return (
    <MyPageView
      provider={account.provider}
      draftVersion={
        draft.status === 'fulfilled' ? draft.value.draft && draft.value.version : undefined
      }
      saved={savedRows}
      household={household.status === 'fulfilled' ? household.value : undefined}
      alerts={
        <AlertSettingsPanel
          settings={alerts.status === 'fulfilled' ? alerts.value : undefined}
          hasRegions={
            household.status === 'fulfilled' && Boolean(household.value?.desired_regions.length)
          }
          publicKey={process.env.VAPID_PUBLIC_KEY ?? null}
        />
      }
    />
  );
}

async function requestTime() {
  await connection();
  return Date.now();
}
