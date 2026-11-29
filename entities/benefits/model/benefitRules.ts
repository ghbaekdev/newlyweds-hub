export const BenefitRule = {
  GUARANTEE: '161300000103',
  HANAM_SCREENING: '404000000111',
} as const;

export type BenefitRuleId = (typeof BenefitRule)[keyof typeof BenefitRule];

export const benefitRules = {
  [BenefitRule.GUARANTEE]: {
    id: BenefitRule.GUARANTEE,
    sourceHash: 'b2728e9cbc5a67ef',
    reviewedOn: '2026-11-28',
    reviewBy: '2027-01-31',
    version: '정부24 2026-05-08 및 경기도 운영 기준',
    primaryUrl: 'https://www.gov.kr/portal/rcvfvrSvc/dtlEx/161300000103',
    supportingUrl: 'https://housing.gg.go.kr/html/51502.do',
    reviewedLocalProvince: '경기도',
  },
  [BenefitRule.HANAM_SCREENING]: {
    id: BenefitRule.HANAM_SCREENING,
    sourceHash: '1f32e46f06957b6b',
    reviewedOn: '2026-11-28',
    reviewBy: '2027-01-31',
    version: '2026년 예비가정 건강첫걸음 안내',
    primaryUrl: 'https://www.hanam.go.kr/health/contents.do?key=948',
    supportingUrl:
      'https://www.hanam.go.kr/health/selectBbsNttView.do?key=915&bbsNo=109&nttNo=62898',
  },
} as const;

export function getBenefitRule(serviceId: string) {
  return Object.hasOwn(benefitRules, serviceId)
    ? benefitRules[serviceId as BenefitRuleId]
    : undefined;
}
