import type { HouseholdProfile } from '../../household-profiles/model/types';
import type {
  EligibilityStatus,
  HousingCondition,
  HousingEligibilityAnswers,
  HousingEligibilityRoute,
  HousingScore,
  HousingSelection,
} from '../model/housingEligibility';
import type { HousingNoticeRuleSet } from '../model/housingNoticeRules';

export const Eligibility = {
  MET: '충족',
  UNMET: '미충족',
  UNKNOWN: '추가 확인 필요',
} as const;

const Family = {
  MARRIED: 'married',
  PROSPECTIVE: 'prospective',
  SINGLE_PARENT: 'singleParent',
  OTHER: 'other',
} as const;
const Benefit = { RECIPIENT: 'recipient', NEAR_POOR: 'nearPoor', NONE: 'none' } as const;
const NONE = 'none';
const MarriageBand = { UP_TO_TWO: 'upToTwo', UP_TO_SEVEN: 'upToSeven' } as const;

type Fact = boolean | undefined;
type Period = HousingEligibilityRoute['period'];

function all(...facts: Fact[]): Fact {
  return facts.includes(false) ? false : facts.includes(undefined) ? undefined : true;
}

function any(...facts: Fact[]): Fact {
  return facts.includes(true) ? true : facts.includes(undefined) ? undefined : false;
}

function status(fact: Fact): EligibilityStatus {
  return fact === undefined ? Eligibility.UNKNOWN : fact ? Eligibility.MET : Eligibility.UNMET;
}

function condition(label: string, fact: Fact, page: number, detail?: string): HousingCondition {
  return { label, status: status(fact), page, detail };
}

function combined(conditions: HousingCondition[]) {
  if (conditions.some((item) => item.status === Eligibility.UNMET)) return Eligibility.UNMET;
  return conditions.some((item) => item.status === Eligibility.UNKNOWN)
    ? Eligibility.UNKNOWN
    : Eligibility.MET;
}

function compare<T>(value: T | undefined, predicate: (value: T) => boolean): Fact {
  return value === undefined ? undefined : predicate(value);
}

function underCap(
  label: string,
  amount: number | undefined,
  cap: number | undefined,
  page: number,
) {
  const detail = [
    amount === undefined ? null : `입력 ${amount.toLocaleString('ko-KR')}원`,
    cap === undefined ? null : `상한 ${cap.toLocaleString('ko-KR')}원`,
  ]
    .filter(Boolean)
    .join(' · ');
  return condition(
    label,
    cap === undefined ? undefined : compare(amount, (value) => value <= cap),
    page,
    detail,
  );
}

function recentMarriage(facts: HousingEligibilityAnswers, earliest: string, asOf: string) {
  return compare(facts.marriedOn, (value) => value >= earliest && value <= asOf);
}

function incomeCap(
  rule: HousingNoticeRuleSet,
  size: number | undefined,
  percent: number | undefined,
) {
  if (size === undefined || size < 1 || percent === undefined) return undefined;
  if (rule.kind === 'rental') return rule.income[percent]?.[size - 1];
  if (size <= 8) return rule.income[percent]?.[Math.max(3, size) - 3];
  const base = rule.income[100][5] + (size - 8) * 579_278;
  return Math.round((base * percent) / 100);
}

function dualRate(dualIncome: Fact, single: number, dual: number) {
  return dualIncome === undefined ? undefined : dualIncome ? dual : single;
}

function score(key: string, label: string, points: number | undefined, page: number): HousingScore {
  return { key, label, points: points ?? null, page };
}

function pointsFor(value: number | undefined, bands: readonly (readonly [number, number])[]) {
  return value === undefined ? undefined : (bands.find(([min]) => value >= min)?.[1] ?? 0);
}

function booleanPoints(fact: Fact, points: number) {
  return fact === undefined ? undefined : fact ? points : 0;
}

function anniversaryBefore(asOf: string, years: number) {
  const result = new Date(`${asOf}T00:00:00Z`);
  const month = result.getUTCMonth();
  result.setUTCFullYear(result.getUTCFullYear() - years);
  if (result.getUTCMonth() !== month) result.setUTCDate(0);
  return result.toISOString().slice(0, 10);
}

function durationPoints(
  since: string | undefined,
  asOf: string,
  bands: readonly (readonly [number, number])[],
) {
  if (!since) return undefined;
  if (since === NONE) return 0;
  const monthOnly = since.length === 7;
  const first = monthOnly ? `${since}-01` : since;
  const last = monthOnly
    ? new Date(Date.UTC(Number(since.slice(0, 4)), Number(since.slice(5)), 0))
        .toISOString()
        .slice(0, 10)
    : since;
  const at = (date: string) =>
    date > asOf
      ? undefined
      : (bands.find(([years]) => date <= anniversaryBefore(asOf, years))?.[1] ?? 1);
  return at(first) === at(last) ? at(first) : undefined;
}

function selection(
  name: string,
  fact: Fact,
  method: string,
  page: number,
  scores: HousingScore[] = [],
): HousingSelection {
  return {
    name,
    method,
    page,
    scores,
    status: status(fact),
    total:
      fact && scores.length && scores.every((item) => item.points !== null)
        ? scores.reduce((sum, item) => sum + (item.points ?? 0), 0)
        : null,
  };
}

function route(
  region: string,
  period: Period,
  conditions: HousingCondition[],
): HousingEligibilityRoute {
  return { region, period, conditions, status: combined(conditions), rank: null, selection: [] };
}

function withProfile(
  rule: HousingNoticeRuleSet,
  household: HouseholdProfile | null,
  answers: HousingEligibilityAnswers,
): HousingEligibilityAnswers {
  if (!household) return answers;
  if (!answers.confirmProfile) {
    const date = household.marriage_registered_on;
    // A marriage registered before the reference date can still be in force today.
    // The sale requires the aggregate duration across remarriages to the same spouse.
    if (
      rule.kind === 'rental' &&
      household.marriage_status === Family.MARRIED &&
      date &&
      date >= rule.marriageFrom &&
      date <= rule.asOf &&
      !answers.family
    )
      return { family: Family.MARRIED, marriedOn: date, ...answers };
    return answers;
  }
  const { marriage_status, applicant_residence_province, applicant_residence_district } = household;
  // A district move cannot establish a province-wide start date. Income and ownership
  // also require the notice's full household scope, so they are confirmed separately.
  const sameProvince =
    !answers.residenceProvince || answers.residenceProvince === applicant_residence_province;
  const sameDistrict =
    sameProvince &&
    (!answers.residenceDistrict || answers.residenceDistrict === applicant_residence_district);
  return {
    family: marriage_status === Family.OTHER ? undefined : (marriage_status ?? undefined),
    marriedOn: household.marriage_registered_on ?? undefined,
    householdSize: household.household_size ?? undefined,
    residenceProvince: applicant_residence_province ?? undefined,
    residenceDistrict: sameProvince ? (applicant_residence_district ?? undefined) : undefined,
    districtSince: sameDistrict ? household.applicant_residence_since?.slice(0, 7) : undefined,
    ...answers,
  };
}

function rental(
  rule: Extract<HousingNoticeRuleSet, { kind: 'rental' }>,
  facts: HousingEligibilityAnswers,
) {
  const married = compare(facts.family, (value) => value === Family.MARRIED);
  const prospective = compare(facts.family, (value) => value === Family.PROSPECTIVE);
  const single = compare(facts.family, (value) => value === Family.SINGLE_PARENT);
  const newlywed = any(
    all(married, recentMarriage(facts, rule.marriageFrom, rule.asOf)),
    all(prospective, facts.canRegisterMarriage),
  );
  const minor = compare(facts.dependentChildren, (count) => count > 0);
  const first = any(facts.newborn, facts.supportedSingleParent);
  const second = any(all(newlywed, minor), all(single, facts.childUnderSeven));
  const third = all(newlywed, minor === undefined ? undefined : !minor);
  const fourth = all(married, facts.childUnderSeven);
  const ranks = [first, second, third, fourth];
  const firstPossible = ranks.findIndex((fact) => fact !== false);
  const rank = firstPossible >= 0 && ranks[firstPossible] === true ? firstPossible + 1 : null;
  const benefitExemption = any(
    compare(facts.benefit, (value) => value !== Benefit.NONE),
    facts.supportedSingleParent,
  );
  const exempt = all(prospective === undefined ? undefined : !prospective, benefitExemption);
  const cap = incomeCap(
    rule,
    facts.householdSize,
    dualRate(single ? false : facts.dualIncome, 70, 90),
  );
  const cappedConditions = [
    underCap('세대 월평균소득', facts.monthlyIncome, cap, 4),
    underCap('세대 총자산', facts.assets, rule.assetCaps[facts.relief ?? -1], 4),
    underCap('자동차 기준가액', facts.car, rule.carCaps[facts.relief ?? -1], 4),
  ];
  const financial =
    exempt === true
      ? [condition('소득·자산 검증 면제', true, 4)]
      : cappedConditions.map((item) =>
          exempt === undefined && item.status === Eligibility.UNMET
            ? {
                ...item,
                status: Eligibility.UNKNOWN,
                detail: [item.detail, '검증 면제 해당 여부 확인'].join(' · '),
              }
            : item,
        );
  return rule.regions.map((region) => {
    const [province, district] = region.split(' ');
    const current = all(
      compare(facts.residenceProvince, (value) => value === province),
      compare(facts.residenceDistrict, (value) => value === district),
    );
    const scores = [
      score(
        'benefitsStatus',
        '수급·차상위',
        facts.benefit === undefined
          ? undefined
          : facts.benefit === Benefit.RECIPIENT
            ? 3
            : facts.benefit === Benefit.NEAR_POOR
              ? 2
              : 0,
        5,
      ),
      score(
        'children',
        '미성년 자녀 수',
        pointsFor(facts.dependentChildren, [
          [3, 4],
          [2, 3],
          [1, 2],
        ]),
        5,
      ),
      score(
        'subscriptionPayments',
        '청약 납입 인정 횟수',
        pointsFor(facts.payments, [
          [24, 3],
          [12, 2],
          [6, 1],
        ]),
        5,
      ),
      score(
        'localResidency',
        '공급 시·군 연속 거주',
        current === false
          ? 0
          : current
            ? durationPoints(facts.districtSince, rule.asOf, [
                [5, 3],
                [3, 2],
              ])
            : undefined,
        5,
      ),
      score('disability', '장애인 등록', booleanPoints(facts.disability, 2), 5),
      score('seniorDependent', '65세 이상 직계존속', booleanPoints(facts.senior, 1), 5),
    ];
    const result = route(region, rule.periods[0], [
      condition(
        '신청 가능 가구 유형',
        any(first, newlywed, all(single, facts.childUnderSeven), fourth),
        3,
      ),
      condition('세대 전원 무주택', facts.homeless, 3),
      condition('배우자 국내 거주·외국인 등록 요건', facts.applicantEligible, 3),
      condition('해당 모집단위 중복 신청·기계약 제한', facts.noRestrictions, 1),
      ...financial,
    ]);
    return {
      ...result,
      rank: result.status === Eligibility.MET ? rank : null,
      selection:
        result.status === Eligibility.UNMET
          ? []
          : [
              selection(
                '동순위 배점',
                rank === null || result.status !== Eligibility.MET ? undefined : true,
                '배점 합계 → 항목 순서별 점수 → 추첨',
                5,
                scores,
              ),
            ],
    };
  });
}

function sale(
  rule: Extract<HousingNoticeRuleSet, { kind: 'sale' }>,
  facts: HousingEligibilityAnswers,
) {
  const region = rule.regions[0];
  const advance = route(region, rule.periods[0], [
    condition('해당 블록 사전청약 당첨', facts.advanceWinner, 15),
    condition('신청자 연령 또는 미성년 세대주 예외', facts.applicantEligible, 2),
    condition(
      '2021-12-29부터 세대 전원 무주택 유지 및 다른 분양 당첨 이력 없음',
      facts.advanceHomeless,
      15,
    ),
    condition('사전청약 지역우선 거주 요건', facts.advanceResidence, 15),
    condition('특별공급·재당첨·중복 신청 제한', facts.noRestrictions, 16),
  ]);
  const married = compare(facts.family, (value) => value === Family.MARRIED);
  const prospective = compare(facts.family, (value) => value === Family.PROSPECTIVE);
  const single = compare(facts.family, (value) => value === Family.SINGLE_PARENT);
  const remarriage = facts.remarriageBand;
  const withinTwo = remarriage
    ? remarriage === MarriageBand.UP_TO_TWO
    : recentMarriage(facts, rule.priorityMarriageFrom, rule.asOf);
  const withinSeven = remarriage
    ? [MarriageBand.UP_TO_TWO, MarriageBand.UP_TO_SEVEN].some((band) => band === remarriage)
    : recentMarriage(facts, rule.marriageFrom, rule.asOf);
  const priority = any(
    all(prospective, facts.canRegisterMarriage),
    all(married, any(withinTwo, facts.childUnderThree)),
    all(single, facts.childUnderThree),
  );
  const regular = any(
    all(married, any(withinSeven, facts.childUnderSeven, facts.childUnderThree)),
    all(single, any(facts.childUnderSeven, facts.childUnderThree)),
  );
  const adjustment = facts.relief === undefined ? undefined : facts.relief * 10;
  const capAt = (percent: number | undefined) =>
    incomeCap(
      rule,
      facts.householdSize,
      adjustment === undefined || percent === undefined ? undefined : percent + adjustment,
    );
  const dualIncome = single ? false : facts.dualIncome;
  const scoredCap = capAt(dualRate(dualIncome, 130, 140));
  const lotteryCap = capAt(dualRate(dualIncome, 130, 200));
  const base = [
    condition(
      '신규 신청 가능 (사전청약 미당첨·미신청·포기)',
      any(
        compare(facts.advanceWinner, (value) => !value),
        facts.advanceWaived,
      ),
      16,
    ),
    condition('신청 가능 가구 유형', any(priority, regular), 16),
    condition('세대 전원 무주택', facts.homeless, 16),
    condition('신청자 연령 또는 미성년 세대주 예외', facts.applicantEligible, 2),
    condition('수도권 거주 또는 장기복무 예외', facts.saleResidenceEligible, 17),
    condition(
      '청약통장 6개월 경과 및 6회 이상 납입 인정',
      all(
        facts.subscriptionSixMonths,
        compare(facts.payments, (count) => count >= 6),
      ),
      16,
    ),
    condition('특별공급·재당첨·중복 신청 제한', facts.noRestrictions, 16),
    underCap('세대 총자산', facts.assets, rule.assetCaps[facts.relief ?? -1], 13),
  ];
  const fresh = route(region, rule.periods[1], [
    ...base,
    underCap('세대 월평균소득 (추첨공급 포함)', facts.monthlyIncome, lotteryCap, 14),
  ]);
  if (fresh.status === Eligibility.UNMET) return [advance, fresh];
  const allocation = rule.regionalAllocations.find(({ code }) => code === facts.saleRegionPriority);
  fresh.regionalAllocation = {
    eligibleShare: facts.saleResidenceEligible ? (allocation?.share ?? null) : null,
    groups: rule.regionalAllocations.map(({ label, share }) => ({ label, share })),
  };

  const scored = all(
    combined(base) === Eligibility.MET ? true : undefined,
    scoredCap === undefined
      ? undefined
      : compare(facts.monthlyIncome, (amount) => amount <= scoredCap),
  );
  const residencePoints =
    facts.residenceProvince === undefined
      ? undefined
      : facts.residenceProvince !== '경기도'
        ? 0
        : durationPoints(facts.provinceSince, rule.asOf, [
            [2, 3],
            [1, 2],
          ]);
  const payments = pointsFor(facts.payments, [
    [24, 3],
    [12, 2],
    [6, 1],
  ]);
  const low = capAt(dualRate(dualIncome, 70, 80));
  const middle = capAt(dualRate(dualIncome, 100, 110));
  const income =
    facts.monthlyIncome === undefined || low === undefined || middle === undefined
      ? undefined
      : facts.monthlyIncome <= low
        ? 3
        : facts.monthlyIncome <= middle
          ? 2
          : 1;
  fresh.selection = [
    selection('1단계 우선공급', all(scored, priority), '배점 후 동점 추첨', 18, [
      score('householdIncome', '가구소득', income, 18),
      score('provinceResidency', '경기도 연속 거주', residencePoints, 18),
      score('subscriptionPayments', '청약 납입 인정 횟수', payments, 18),
    ]),
    selection(
      '2단계 일반공급',
      all(scored, any(regular, priority)),
      '우선공급 낙첨자 포함 · 배점 후 동점 추첨',
      19,
      [
        score(
          'children',
          '미성년 자녀 수',
          pointsFor(facts.dependentChildren, [
            [3, 3],
            [2, 2],
            [1, 1],
          ]),
          19,
        ),
        score(
          'homelessPeriod',
          '무주택기간',
          durationPoints(facts.homelessScoreSince, rule.asOf, [
            [3, 3],
            [1, 2],
          ]),
          19,
        ),
        score('provinceResidency', '경기도 연속 거주', residencePoints, 19),
        score('subscriptionPayments', '청약 납입 인정 횟수', payments, 19),
      ],
    ),
    selection('3단계 추첨공급', fresh.status === Eligibility.MET ? true : undefined, '추첨', 19),
  ];
  return [advance, fresh];
}

export function evaluateHousingNotice(
  rule: HousingNoticeRuleSet,
  household: HouseholdProfile | null,
  answers: HousingEligibilityAnswers = {},
) {
  const facts = withProfile(rule, household, answers);
  return rule.kind === 'rental' ? rental(rule, facts) : sale(rule, facts);
}
