export const HomeOwnership = {
  OWNED: 'owned',
  NOT_OWNED: 'not_owned',
  UNKNOWN: 'unknown',
} as const;
export type HomeOwnership = (typeof HomeOwnership)[keyof typeof HomeOwnership];

export const MarriageStatus = {
  PROSPECTIVE: 'prospective',
  MARRIED: 'married',
  OTHER: 'other',
} as const;
export type MarriageStatus = (typeof MarriageStatus)[keyof typeof MarriageStatus];

export type HousingConditions = {
  applicantBirthYear?: number | null;
  partnerBirthYear?: number | null;
  depositCapKrw?: number | null;
  monthlyRentCapKrw?: number | null;
  householdHomeOwnership?: HomeOwnership | null;
  assessedHouseholdIncomeKrw?: number | null;
  dualIncome?: boolean | null;
  totalAssetsKrw?: number | null;
  hasVehicle?: boolean | null;
  vehicleValueKrw?: number | null;
  singleParent?: boolean | null;
  supportedSingleParent?: boolean | null;
  pregnant?: boolean | null;
  children?: { bornOn: string | null; adoptedOn: string | null }[] | null;
  accessibleHousingEligible?: boolean | null;
  benefitRecipient?: boolean | null;
  nearPovertyEligible?: boolean | null;
  hasHousingSubscription?: boolean | null;
  subscriptionPayments?: number | null;
};

export type HouseholdProfile = {
  desired_regions: string[];
  applicant_monthly_income_krw: number | null;
  partner_monthly_income_krw: number | null;
  applicant_home_ownership: HomeOwnership | null;
  partner_home_ownership: HomeOwnership | null;
  applicant_residence_province: string | null;
  applicant_residence_district: string | null;
  applicant_residence_since: string | null;
  partner_residence_province: string | null;
  partner_residence_district: string | null;
  partner_residence_since: string | null;
  marriage_status: MarriageStatus | null;
  marriage_registered_on: string | null;
  household_size: number | null;
  housing_conditions?: HousingConditions | null;
};
