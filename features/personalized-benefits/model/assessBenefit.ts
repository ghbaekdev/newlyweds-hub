'use server';

import { isWithdrawalPending } from '@/entities/account-withdrawals/api/isWithdrawalPending';
import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getBenefits } from '@/entities/benefits/api/getBenefits';
import { benefitDate, evaluateBenefit } from '@/entities/benefits/lib/evaluateBenefit';
import {
  findBenefitCandidates,
  housingBenefitContext,
} from '@/entities/benefits/lib/personalizedBenefits';
import { getBenefitRule } from '@/entities/benefits/model/benefitRules';
import {
  type BenefitAssessment,
  type BenefitContext,
  BenefitMode,
} from '@/entities/benefits/model/personalizedBenefits';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getHousingDetail } from '@/entities/housing-notices/api/getHousingDetail';
import { getMyhomeNotice } from '@/entities/housing-notices/api/getMyhomeNotice';

import { parseBenefitAnswers } from '../lib/benefitQuestions';

export type BenefitScope =
  | { mode: typeof BenefitMode.CURRENT }
  | { mode: typeof BenefitMode.MOVE; region: string }
  | { mode: typeof BenefitMode.NOTICE; slug: string; region: string; option: string };

export type BenefitActionResult =
  { assessment: BenefitAssessment; asOf: string } | { message: string } | null;

export async function assessBenefit(
  id: string,
  scope: BenefitScope,
  _previous: BenefitActionResult,
  form: FormData,
): Promise<BenefitActionResult> {
  const rule = getBenefitRule(id);
  if (!rule) return { message: '개인 판정을 준비 중인 혜택이에요.' };
  try {
    const account = await getCurrentAccount();
    if (!account || (await isWithdrawalPending()))
      return { message: '활성 계정으로 로그인해 주세요.' };
    const [profile, benefits] = await Promise.all([getHouseholdProfile(account.id), getBenefits()]);
    if (!profile) return { message: '마이페이지에서 가구 조건을 저장해 주세요.' };
    const benefit = benefits.find((item) => item.service_id === id);
    if (!benefit) return { message: '현재 카탈로그에 없는 혜택이에요.' };

    const now = Date.now();
    const asOf = benefitDate(now);
    let context: BenefitContext = { mode: BenefitMode.CURRENT, profile };
    if (scope.mode === BenefitMode.NOTICE) {
      const result = await getMyhomeNotice(scope.slug);
      if (!result) return { message: '현재 공고를 확인할 수 없어요.' };
      const { notice, verified } = result;
      const detail = await getHousingDetail(notice);
      const housing = housingBenefitContext(
        { notice, facts: detail?.result.facts, unverified: !verified },
        scope.region,
        scope.option,
        now,
      );
      if (housing.referenceOnly || housing.unverified)
        return { message: '공고의 현재 접수 일정과 최신 원문을 확인해 주세요.' };
      if (!findBenefitCandidates([benefit], housing, housing.kind).length)
        return { message: '이 공급 지역·유형에 연결된 혜택을 확인할 수 없어요.' };
      context = { ...housing, profile };
    } else {
      if (scope.mode === BenefitMode.MOVE) {
        if (!profile.desired_regions.includes(scope.region))
          return { message: '마이페이지에서 희망 지역을 저장해 주세요.' };
        context = { ...scope, profile };
      }
      if (!findBenefitCandidates([benefit], context).length)
        return { message: '현재 선택한 지역에서 혜택을 확인할 수 없어요.' };
    }
    return {
      assessment: evaluateBenefit(
        benefit,
        context,
        asOf,
        parseBenefitAnswers(rule.id, scope.mode, form),
      ),
      asOf,
    };
  } catch {
    return { message: '판정에 필요한 정보를 불러오지 못했어요. 다시 시도해 주세요.' };
  }
}
