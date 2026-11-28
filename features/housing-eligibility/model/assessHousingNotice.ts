'use server';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { evaluateHousingNotice } from '@/entities/housing-notices/lib/evaluateHousingNotice';
import {
  ApplicationStatus,
  getNoticeRuleAvailability,
  getRouteApplicationStatus,
} from '@/entities/housing-notices/lib/getApplicationStatus';
import type { HousingEligibilityRoute } from '@/entities/housing-notices/model/housingEligibility';
import { housingNoticeRules } from '@/entities/housing-notices/model/housingNoticeRules';

import { parseHousingEligibilityAnswers } from '../lib/housingEligibilityFields';

type Assessment = { routes: HousingEligibilityRoute[] } | { message: string } | null;

export async function assessHousingNotice(
  slug: string,
  _previous: Assessment,
  form: FormData,
): Promise<Assessment> {
  const rule = Object.hasOwn(housingNoticeRules, slug) ? housingNoticeRules[slug] : undefined;
  if (!rule) return { message: '이 공고는 판정 준비 중이에요.' };
  try {
    const account = await getCurrentAccount();
    if (!account || (await isWithdrawalPending()))
      return { message: '활성 계정으로 로그인해 주세요.' };
    const catalog = await getMyhomeCatalog();
    const item = catalog?.verificationUnavailable
      ? undefined
      : catalog?.notices.find((notice) => notice.slug === slug);
    const now = Date.now();
    if (getNoticeRuleAvailability(rule, item, now) !== 'available') {
      return { message: '현재 접수 일정 또는 공고문 버전을 다시 확인해 주세요.' };
    }
    const region = rule.kind === 'rental' ? form.get('region') : rule.regions[0];
    if (typeof region !== 'string' || !rule.regions.includes(region))
      return { message: '판정할 공급 지역을 선택해 주세요.' };
    const answers = parseHousingEligibilityAnswers(form, rule.kind, rule.asOf);
    const profile = await getHouseholdProfile(account.id).catch((error: unknown) => {
      if (answers.confirmProfile) throw error;
      return null;
    });
    return {
      routes: evaluateHousingNotice(rule, profile, answers).filter(
        (route) =>
          route.region === region &&
          getRouteApplicationStatus(route.period, now) !== ApplicationStatus.CLOSED,
      ),
    };
  } catch {
    return { message: '판정에 필요한 정보를 불러오지 못했어요. 다시 시도해 주세요.' };
  }
}
