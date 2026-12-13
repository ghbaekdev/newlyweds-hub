import { MarriageStatus } from '../../household-profiles/model/types.ts';
import { HousingCostContract } from '../../housing-notices/model/myhomeCatalog.ts';
import { BenefitRule, benefitRules, getBenefitRule } from '../model/benefitRules.ts';
import type {
  BenefitAnswers,
  BenefitAssessment,
  BenefitCheck,
  BenefitContext,
} from '../model/personalizedBenefits';
import { BenefitDecision, BenefitMode } from '../model/personalizedBenefits.ts';
import type { Benefit } from '../model/types';
import { DeadlineType, EligibilityScope } from '../model/types.ts';
import { dateYearsBefore, registeredResidency } from './benefitResidency.ts';
import { inferLocalYouth, youthEligibilityNotes } from './youthEligibilityNotes.ts';

type Check = { value: boolean | undefined; reason: string };
type Route = NonNullable<BenefitAssessment['routes']>[number];

export function benefitDate(now = Date.now()) {
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function check(value: boolean | undefined, reason: string): Check {
  return { value, reason };
}

function status(checks: Check[]): BenefitCheck {
  if (checks.some(({ value }) => value === false)) return BenefitDecision.UNMET;
  return checks.every(({ value }) => value === true) ? BenefitDecision.MET : BenefitDecision.CHECK;
}

function combine(values: BenefitCheck[]) {
  if (values.includes(BenefitDecision.MET)) return BenefitDecision.MET;
  return values.every((value) => value === BenefitDecision.UNMET)
    ? BenefitDecision.UNMET
    : BenefitDecision.CHECK;
}

function makeRoute(label: string, checks: Check[], application: string): Route {
  const decision = status(checks);
  const visibleValue =
    decision === BenefitDecision.MET
      ? true
      : decision === BenefitDecision.UNMET
        ? false
        : undefined;
  return {
    label,
    status: decision,
    application,
    reasons: checks.filter(({ value }) => value === visibleValue).map(({ reason }) => reason),
  };
}

function invert(value: boolean | undefined) {
  return value === undefined ? undefined : !value;
}

function owned(value: string | null | undefined) {
  if (value === 'owned') return true;
  if (value === 'not_owned') return false;
  return undefined;
}

function any(...values: (boolean | undefined)[]) {
  return values.some((value) => value === true)
    ? true
    : values.every((value) => value === false)
      ? false
      : undefined;
}

function withinMarriageYears(context: BenefitContext, asOf: string, years: number) {
  const { profile } = context;
  if (profile?.marriage_status && profile.marriage_status !== 'married') return false;
  const registered = profile?.marriage_registered_on;
  if (!registered || !profile?.marriage_status || registered > asOf) return undefined;
  return registered >= dateYearsBefore(asOf, years);
}

function limit(value: number | undefined, max: number) {
  return value === undefined ? undefined : value <= max;
}

function benefitApplication(benefit: Benefit, asOf: string, reviewed: boolean) {
  if (benefit.apply_end && asOf > benefit.apply_end) return '접수 종료';
  if (benefit.apply_start && asOf < benefit.apply_start) return '접수 예정';
  if (reviewed && benefit.service_id === BenefitRule.GUARANTEE) return '지자체 접수·예산 확인 필요';
  if (reviewed && benefit.service_id === BenefitRule.HANAM_SCREENING)
    return '평일 방문 접수 · 운영시간 확인';
  if (
    benefit.deadline_type === DeadlineType.PERIOD &&
    benefit.apply_start &&
    benefit.apply_end &&
    !benefit.stale_suspect
  )
    return '카탈로그 기준 접수 기간';
  return '공식 접수 일정 확인 필요';
}

function guaranteeChecks(
  context: BenefitContext,
  asOf: string,
  answers: BenefitAnswers,
  application: string,
) {
  const { profile } = context;
  const married = profile?.marriage_status === 'married';
  // 나이로 청년 여부를 추정하는 것은 미혼 사용자에게만 한다(신혼 결과는 이전과 같게 둔다)
  const localYouth =
    answers.localYouth ??
    (profile?.marriage_status === MarriageStatus.OTHER
      ? inferLocalYouth(profile, asOf)
      : undefined);
  const ownership = any(
    owned(profile?.housing_conditions?.householdHomeOwnership),
    answers.applicantOwnsRight,
    ...(married || !profile?.marriage_status ? [answers.partnerOwnsRight] : []),
  );
  const household = [
    check(profile?.marriage_status ? true : undefined, '법적 혼인 상태와 소득 산정 대상'),
    check(invert(ownership), '세대 전원의 무주택 요건(분양권·입주권 포함)'),
  ];
  const marriage = withinMarriageYears(context, asOf, 7);
  const incomeRoutes = [
    {
      label: '신혼부부',
      checks: [
        check(marriage, '신청일 기준 혼인신고 7년 이내'),
        check(limit(answers.annualIncome, 75_000_000), '부부 합산 연소득 7,500만 원 이하'),
      ],
    },
    {
      label: '청년',
      checks: [
        check(localYouth, '신청 지자체의 청년 연령 기준'),
        check(limit(answers.annualIncome, 50_000_000), '증빙 연소득 5,000만 원 이하'),
      ],
    },
    {
      label: '청년 외 일반',
      checks: [
        check(invert(localYouth), '신청 지자체의 청년 연령 기준에 해당하지 않음'),
        check(limit(answers.annualIncome, 60_000_000), '증빙 연소득 6,000만 원 이하'),
      ],
    },
  ];
  const notice = context.mode === BenefitMode.NOTICE;
  const contract = notice ? context.property.kind : answers.contract;
  const deposit = notice ? context.property.depositKrw : answers.deposit;
  const property = [
    check(
      contract === undefined
        ? undefined
        : contract === HousingCostContract.RENTAL || contract === HousingCostContract.PUBLIC_RENTAL,
      '지원 대상 주거용 임대차계약(등록 민간임대주택 등 제외)',
    ),
    check(limit(deposit, 300_000_000), '계약서 또는 공고 기준 임차보증금 3억 원 이하'),
    check(answers.validGuarantee, '신청일에 유효한 반환보증과 보증료 납부'),
  ];
  const residence = notice
    ? context.region.includes('|')
      ? answers.tenantAddressConfirmed
      : undefined
    : context.mode === BenefitMode.MOVE
      ? undefined
      : answers.eligibleTenant;
  const province =
    context.mode === BenefitMode.CURRENT
      ? profile?.applicant_residence_province
      : context.region.split('|')[0];
  const applicationConditions = [
    check(residence, '임차주택 주소지의 신청인 등록·전입 요건'),
    check(answers.eligibleTenant, '국내 거주 내국인 개인 임차·계약 여부'),
    check(invert(answers.previouslySupportedGuarantee), '같은 보증서 번호로 보증료를 받은 이력'),
    ...(province === benefitRules[BenefitRule.GUARANTEE].reviewedLocalProvince
      ? [
          check(
            invert(answers.recentPayment),
            '경기도 동일 시·군·구에서 지급 후 2년 이내 재신청 여부',
          ),
        ]
      : []),
    check(
      answers.duplicateConfirmed === true ? true : undefined,
      '중복 수혜 확인 필요 · 관할 지자체 기준',
    ),
  ];
  const routes = incomeRoutes.map(({ label, checks }) =>
    makeRoute(label, [...household, ...checks, ...property, ...applicationConditions], application),
  );
  return {
    status: combine(routes.map((route) => route.status)),
    householdStatus: combine(incomeRoutes.map(({ checks }) => status([...household, ...checks]))),
    propertyStatus: status(property),
    routes,
    ...(answers.localYouth === undefined && localYouth !== undefined
      ? { inferred: ['localYouth' as const] }
      : {}),
  };
}

function screeningChecks(
  context: BenefitContext,
  asOf: string,
  answers: BenefitAnswers,
  application: string,
) {
  const residency = registeredResidency(context, '경기도|하남시', EligibilityScope.EITHER, asOf);
  const marriage = context.profile?.marriage_status;
  const conditions = [
    check(residency, '신청일 주민등록상 하남시 거주'),
    check(
      marriage == null ? undefined : marriage === 'married' || marriage === 'prospective',
      '예비부부 또는 혼인한 부부',
    ),
    check(answers.pregnancyPlan, '임신 준비 여부'),
    check(invert(answers.alreadyScreened), '이 사업의 검진 지원 이력(최대 1회)'),
  ];
  const routes = [
    makeRoute(
      '첫째 자녀 출산 전',
      [...conditions, check(answers.beforeFirstBirth, '첫째 자녀 출산 전')],
      application,
    ),
    makeRoute(
      '혼인신고 1년 이내',
      [
        ...conditions,
        check(withinMarriageYears(context, asOf, 1), '신청일 기준 혼인신고 1년 이내'),
      ],
      application,
    ),
  ];
  return { status: combine(routes.map((route) => route.status)), routes };
}

export function evaluateBenefit(
  benefit: Benefit,
  context: BenefitContext,
  asOf: string,
  answers: BenefitAnswers = {},
): BenefitAssessment {
  const rule = getBenefitRule(benefit.service_id);
  const reviewCurrent =
    rule &&
    rule.sourceHash === benefit.source_hash &&
    !benefit.stale_suspect &&
    rule.reviewedOn <= asOf &&
    asOf <= rule.reviewBy;
  const application = benefitApplication(benefit, asOf, Boolean(reviewCurrent));
  if (!context.profile || (context.mode === BenefitMode.NOTICE && context.referenceOnly)) {
    return { status: BenefitDecision.CANDIDATE, application, reasons: [] };
  }
  if (!rule)
    return {
      status: BenefitDecision.CANDIDATE,
      application,
      reasons: [
        '개인 자격 기준은 공식 안내에서 확인해 주세요.',
        ...youthEligibilityNotes(benefit, context.profile, asOf),
        ...(context.mode !== BenefitMode.CURRENT && benefit.residency_required
          ? [
              benefit.eligibility?.residency?.text ??
                (benefit.residency_min_months
                  ? `신청 전 연속 거주 ${benefit.residency_min_months}개월 요건 확인`
                  : '전입·거주 요건 확인'),
            ]
          : []),
      ],
    };
  if (!reviewCurrent)
    return {
      status: BenefitDecision.CHECK,
      application,
      reasons: ['카탈로그 변경 또는 검토 기한 경과로 공식 원문을 다시 확인해야 해요.'],
    };

  const result =
    rule.id === BenefitRule.GUARANTEE
      ? guaranteeChecks(context, asOf, answers, application)
      : screeningChecks(context, asOf, answers, application);
  const relevant = result.routes.filter(({ status }) => status === result.status);
  return {
    ...result,
    application,
    reasons: [...new Set(relevant.flatMap(({ reasons }) => reasons))],
  };
}
