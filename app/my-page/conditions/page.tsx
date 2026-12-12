import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import { withdrawalStatusPath } from '@/features/account-withdrawals/lib/withdrawalPaths';
import {
  type ConditionDraft,
  conditionSteps,
  reviewStep,
} from '@/features/household-profiles/lib/conditionDraft';
import HouseholdProfileForm from '@/features/household-profiles/ui/HouseholdProfileForm';
import {
  CONDITIONS_ON,
  housingSearchParams,
} from '@/features/housing-filters/lib/housingSearchParams';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdConditionDraft } from '@/entities/household-profiles/api/getHouseholdConditionDraft';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';

export const metadata: Metadata = { title: '내 조건 입력', robots: { index: false } };

type Props = Pick<PageProps<'/my-page/conditions'>, 'searchParams'>;

export default function ConditionsPage({ searchParams }: Props) {
  return (
    <main className="conditions-onboarding hub-page">
      <div className="mx-auto w-full max-w-md px-5 py-7 sm:py-12">
        <div className="mb-6 flex items-center justify-between gap-3">
          <p className="text-hub-muted text-sm font-semibold">내 조건</p>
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
  const fromHousing = params.from === 'housing';
  const notice =
    fromHousing &&
    typeof params.notice === 'string' &&
    /^(rent|sale|sh|gh|lh|gh-apply-[0-9]+)-[0-9]+$/.test(params.notice)
      ? params.notice
      : undefined;
  const housingPath = notice ? `/housing/${notice}` : '/housing';
  const item =
    typeof params.item === 'string' && /^\d{1,2}$/.test(params.item)
      ? Number(params.item)
      : undefined;
  const editParams = new URLSearchParams(filters);
  if (fromHousing) editParams.set('from', 'housing');
  if (notice) editParams.set('notice', notice);
  if (item !== undefined) editParams.set('item', String(item));
  const editPath = `/my-page/conditions${editParams.size ? `?${editParams}` : ''}`;
  if (!account) redirect(loginPath(editPath));
  if (await isWithdrawalPending()) redirect(withdrawalStatusPath);
  const draft = await getHouseholdConditionDraft<ConditionDraft>(account.id).catch(() => undefined);
  const profile = await getHouseholdProfile(account.id).catch(() => undefined);
  if (profile === undefined || draft === undefined) {
    return <p role="alert">저장한 조건을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>;
  }
  const returnSearch = filters.size ? `?${filters}` : '';
  // 목록에서 조건을 입력하러 왔으면 저장한 뒤 바로 내 조건으로 검색한다.
  if (!notice) filters.set('conditions', CONDITIONS_ON);
  const afterSave = fromHousing
    ? `${housingPath}${filters.size ? `?${filters}` : ''}${notice ? '#housing-match' : '#my-conditions'}`
    : '/my-page#household-conditions';
  const editItem =
    item !== undefined && item < reviewStep && conditionSteps(profile).includes(item)
      ? item
      : undefined;
  return (
    <>
      {fromHousing && (
        <Link
          className="text-hub-accent inline-flex min-h-11 items-center text-sm underline"
          href={`${housingPath}${returnSearch}`}
        >
          {notice ? '공고 상세로' : '공고 목록으로'}
        </Link>
      )}
      <HouseholdProfileForm
        key={`${draft.version}:${editItem}`}
        applied={profile}
        initialDraft={draft.draft}
        initialVersion={draft.version}
        item={editItem}
        afterSave={afterSave}
        editPath={editPath}
      />
    </>
  );
}
