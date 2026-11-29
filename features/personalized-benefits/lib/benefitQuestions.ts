import { BenefitRule, type BenefitRuleId } from '@/entities/benefits/model/benefitRules';
import { type BenefitAnswers, BenefitMode } from '@/entities/benefits/model/personalizedBenefits';
import { HousingCostContract } from '@/entities/housing-notices/model/myhomeCatalog';

type Question =
  | { name: keyof BenefitAnswers; label: string; kind: 'boolean' | 'number'; help?: string }
  | {
      name: keyof BenefitAnswers;
      label: string;
      kind: 'select';
      options: [string, string][];
      help?: string;
    };

export function benefitQuestions(rule: BenefitRuleId, mode: BenefitMode): Question[] {
  if (rule === BenefitRule.HANAM_SCREENING) {
    return [
      { name: 'pregnancyPlan', label: '현재 임신을 준비 중인가요?', kind: 'boolean' },
      { name: 'beforeFirstBirth', label: '첫째 자녀를 아직 출산하지 않았나요?', kind: 'boolean' },
      {
        name: 'alreadyScreened',
        label: '하남시에서 이 검진을 지원받은 적이 있나요?',
        kind: 'boolean',
      },
    ];
  }
  const housing: Question[] =
    mode === BenefitMode.NOTICE
      ? [
          {
            name: 'tenantAddressConfirmed',
            label: '신청인이 이 임차주택에 주민등록을 두고 있나요?',
            help: '전입 전이라면 미확인으로 두고, 실제 전입 후에 확인하세요.',
            kind: 'boolean',
          },
        ]
      : [
          {
            name: 'contract',
            label: '임차주택 계약 유형',
            kind: 'select',
            options: [
              [HousingCostContract.RENTAL, '대상 주거용 임대차계약'],
              [HousingCostContract.REGISTERED_RENTAL, '등록임대사업자의 등록 민간임대주택'],
              [HousingCostContract.SALE, '분양·매매'],
            ],
          },
          { name: 'deposit', label: '계약서에 적힌 임차보증금(원)', kind: 'number' },
        ];
  return [
    {
      name: 'annualIncome',
      label: '증빙 서류상 연소득(원)',
      kind: 'number',
      help: '신청 시 제출할 소득 증빙을 기준으로 입력하세요. 미혼은 본인, 혼인신고를 했다면 부부 합산 금액이에요.',
    },
    {
      name: 'localYouth',
      label: '신청 지자체의 청년 연령 기준에 해당하나요?',
      kind: 'boolean',
      help: '청년 신청 경로의 연령은 관할 지자체 공고에서 확인할 수 있어요.',
    },
    { name: 'applicantOwnsRight', label: '신청인이 분양권·입주권을 갖고 있나요?', kind: 'boolean' },
    { name: 'partnerOwnsRight', label: '배우자가 분양권·입주권을 갖고 있나요?', kind: 'boolean' },
    ...housing,
    {
      name: 'eligibleTenant',
      label:
        mode === BenefitMode.CURRENT
          ? '임차주택에 주민등록을 둔 국내 거주 내국인 개인 임차인인가요?'
          : '신청인이 국내 거주 내국인 개인 임차인인가요?',
      kind: 'boolean',
    },
    {
      name: 'validGuarantee',
      label: '유효한 반환보증에 가입하고 보증료를 냈나요?',
      kind: 'boolean',
    },
    {
      name: 'previouslySupportedGuarantee',
      label: '같은 보증서 번호로 보증료를 지원받은 적이 있나요?',
      kind: 'boolean',
    },
    {
      name: 'recentPayment',
      label: '경기도에서 신청한다면 같은 시·군·구에서 최근 2년 안에 지원받았나요?',
      kind: 'boolean',
    },
    {
      name: 'duplicateConfirmed',
      label: '관할 지자체에 중복 수혜 가능 여부를 확인했나요?',
      help: '중복되는 지원이 없거나, 함께 받을 수 있다고 확인한 경우 예를 선택하세요.',
      kind: 'boolean',
    },
  ];
}

export function parseBenefitAnswers(
  rule: BenefitRuleId,
  mode: BenefitMode,
  form: FormData,
): BenefitAnswers {
  const result: Record<string, number | boolean | string> = {};
  for (const field of benefitQuestions(rule, mode)) {
    const value = form.get(field.name);
    if (typeof value !== 'string' || !value) continue;
    if (field.kind === 'boolean' && (value === 'yes' || value === 'no'))
      result[field.name] = value === 'yes';
    if (field.kind === 'number' && /^\d{1,15}$/.test(value)) result[field.name] = Number(value);
    if (field.kind === 'select' && field.options.some(([key]) => key === value))
      result[field.name] = value;
  }
  return result;
}
