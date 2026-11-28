import type { MyhomeNoticeDetail } from './myhomeNoticeDetails';

export type HousingEligibilityAnswers = Partial<{
  confirmProfile: boolean;
  family: 'married' | 'prospective' | 'singleParent' | 'other';
  marriedOn: string;
  remarriageBand: 'upToTwo' | 'upToSeven' | 'overSeven';
  canRegisterMarriage: boolean;
  homeless: boolean;
  applicantEligible: boolean;
  newborn: boolean;
  childUnderThree: boolean;
  childUnderSeven: boolean;
  dependentChildren: number;
  supportedSingleParent: boolean;
  benefit: 'recipient' | 'nearPoor' | 'none';
  householdSize: number;
  monthlyIncome: number;
  dualIncome: boolean;
  relief: number;
  assets: number;
  car: number;
  payments: number;
  residenceProvince: string;
  residenceDistrict: string;
  provinceSince: string;
  districtSince: string;
  disability: boolean;
  senior: boolean;
  noRestrictions: boolean;
  advanceWinner: boolean;
  advanceWaived: boolean;
  advanceHomeless: boolean;
  advanceResidence: boolean;
  saleResidenceEligible: boolean;
  saleRegionPriority: 'ansan' | 'gyeonggi' | 'metro';
  subscriptionSixMonths: boolean;
  homelessScoreSince: string;
}>;

export type EligibilityStatus = '충족' | '미충족' | '추가 확인 필요';

export type HousingCondition = {
  label: string;
  status: EligibilityStatus;
  page: number;
  detail?: string;
};

export type HousingScore = {
  key: string;
  label: string;
  points: number | null;
  page: number;
};

export type HousingSelection = {
  name: string;
  status: EligibilityStatus;
  method: string;
  page: number;
  scores: HousingScore[];
  total: number | null;
};

export type HousingEligibilityRoute = {
  region: string;
  period: MyhomeNoticeDetail['applicationPeriods'][number];
  status: EligibilityStatus;
  conditions: HousingCondition[];
  rank: number | null;
  regionalAllocation?: { eligibleShare: number | null; groups: { label: string; share: number }[] };
  selection: HousingSelection[];
};
