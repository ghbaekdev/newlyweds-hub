import type { HouseholdProfile } from '../../household-profiles/model/types';
import type {
  HousingCostContract,
  HousingCostOption,
} from '../../housing-notices/model/myhomeCatalog';
import type { MyhomeKind } from '../../housing-notices/model/types';
import type { Benefit } from './types';

export const BenefitMode = { CURRENT: 'current', MOVE: 'move', NOTICE: 'notice' } as const;
export type BenefitMode = (typeof BenefitMode)[keyof typeof BenefitMode];

export const BenefitGroup = { HOUSING: 'housing', LIFE: 'life' } as const;

export type BenefitContext =
  | { mode: typeof BenefitMode.CURRENT; profile?: HouseholdProfile | null }
  | { mode: typeof BenefitMode.MOVE; region: string; profile?: HouseholdProfile | null }
  | {
      mode: typeof BenefitMode.NOTICE;
      region: string;
      referenceOnly?: boolean;
      property: { kind?: HousingCostContract; depositKrw?: number };
      profile?: HouseholdProfile | null;
    };

export type NoticeBenefitContext = Extract<BenefitContext, { mode: typeof BenefitMode.NOTICE }> & {
  regions: { value: string; label: string }[];
  options: HousingCostOption[];
  selectedOption: string;
  kind: MyhomeKind;
  unverified: boolean;
  cancelled: boolean;
};

export type AddressRole = 'applicant' | 'partner';
export type BenefitCandidate = { benefit: Benefit; addressRoles: AddressRole[] };

export const BenefitDecision = {
  MET: 'met',
  UNMET: 'unmet',
  CHECK: 'check',
  CANDIDATE: 'candidate',
} as const;
export type BenefitDecision = (typeof BenefitDecision)[keyof typeof BenefitDecision];
export type BenefitCheck = Exclude<BenefitDecision, typeof BenefitDecision.CANDIDATE>;

export type BenefitAssessment = {
  status: BenefitDecision;
  application: string;
  reasons: string[];
  householdStatus?: BenefitCheck;
  propertyStatus?: BenefitCheck;
  inferred?: (keyof BenefitAnswers)[];
  routes?: { label: string; status: BenefitCheck; application: string; reasons: string[] }[];
};

export type BenefitAnswers = {
  annualIncome?: number;
  deposit?: number;
  contract?: HousingCostContract;
  localYouth?: boolean;
  eligibleTenant?: boolean;
  tenantAddressConfirmed?: boolean;
  validGuarantee?: boolean;
  previouslySupportedGuarantee?: boolean;
  recentPayment?: boolean;
  duplicateConfirmed?: boolean;
  applicantOwnsRight?: boolean;
  partnerOwnsRight?: boolean;
  pregnancyPlan?: boolean;
  beforeFirstBirth?: boolean;
  alreadyScreened?: boolean;
};
