'use server';

import { revalidatePath } from 'next/cache';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { clearGuestConditions } from '@/entities/household-profiles/api/clearGuestConditions';
import { getGuestConditions } from '@/entities/household-profiles/api/getGuestConditions';
import { getHouseholdConditionDraft } from '@/entities/household-profiles/api/getHouseholdConditionDraft';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { writeHouseholdConditionDraft } from '@/entities/household-profiles/api/writeHouseholdConditionDraft';
import { toGuestProfile } from '@/entities/household-profiles/lib/guestConditions';

import { type ConditionDraft, mergeConditionProfile } from '../lib/conditionDraft';
import { GuestImportChoice } from './guestImportChoice';

type Result =
  | { error: string; signedOut?: boolean }
  /** `resumed`면 옮긴 초안을 이어서 작성한다. */
  | { error: null; signedOut?: never; resumed: boolean };

const choices: readonly GuestImportChoice[] = Object.values(GuestImportChoice);

/**
 * 로그인 전에 이 브라우저에 담아 둔 조건을 본인이 고른 대로 계정에 저장하거나 지운다.
 * 계정에 작성 중인 초안이 있으면 그 초안을 두고, 없을 때만 브라우저의 초안을 옮긴다.
 */
export async function resolveGuestConditions(choice: GuestImportChoice): Promise<Result> {
  if (!choices.includes(choice)) return { error: '다시 선택해 주세요.' };
  try {
    const account = await getCurrentAccount();
    if (!account) return { error: '로그인이 만료됐어요. 다시 로그인해 주세요.', signedOut: true };
    if (await isWithdrawalPending()) return { error: '탈퇴 처리 중에는 조건을 저장할 수 없어요.' };
    if (choice === GuestImportChoice.DISCARD) {
      await clearGuestConditions();
      return { error: null, resumed: false };
    }

    const { profile, draft } = await getGuestConditions<ConditionDraft>();
    const current = await getHouseholdConditionDraft<ConditionDraft>(account.id);
    // 쿠키의 초안은 모양만 확인돼 있다. 조건에 얹었을 때 폼이 받는 값인지 다시 본다.
    const base = profile ?? (current.draft ? null : await getHouseholdProfile(account.id));
    const moved =
      !current.draft &&
      draft &&
      Object.keys(draft.patch).length > 0 &&
      toGuestProfile(mergeConditionProfile(base, draft.patch).profile)
        ? draft
        : null;
    if (profile || moved) {
      const result = await writeHouseholdConditionDraft(
        current.version,
        crypto.randomUUID(),
        current.draft ?? moved,
        profile && { ...profile, housing_conditions: profile.housing_conditions ?? null },
      );
      if (result === 'unauthorized')
        return { error: '로그인이 만료됐어요. 다시 로그인해 주세요.', signedOut: true };
      if (result !== 'saved')
        return { error: '다른 탭이나 기기에서 조건이 변경됐어요. 다시 시도해 주세요.' };
    }
    await clearGuestConditions();
    revalidatePath('/my-page');
    if (profile) {
      revalidatePath('/housing');
      revalidatePath('/housing/[slug]', 'page');
      revalidatePath('/benefits/personalized');
    }
    return { error: null, resumed: !profile && Boolean(moved) };
  } catch {
    return { error: '조건을 저장하지 못했어요. 다시 시도해 주세요.' };
  }
}
