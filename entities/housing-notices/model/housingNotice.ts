import type { ApplicationStatus } from '../lib/getApplicationStatus';
import type { HousingTarget, HousingTenure } from './housingDetail';
import type { MyhomeKind } from './types';

export const AssessmentStatus = {
  ELIGIBLE: '적합',
  UNKNOWN: '확인 필요',
  INELIGIBLE: '부적합',
} as const;
export type AssessmentStatus = (typeof AssessmentStatus)[keyof typeof AssessmentStatus];

export type AssessmentItem = {
  key:
    | 'region'
    | 'budget'
    | 'homeless'
    | 'income'
    | 'assets'
    | 'age'
    | 'marriage'
    | 'target'
    | 'subscription';
  label: string;
  status: AssessmentStatus;
  reason: string;
};

/** 저장한 가구 조건으로 미리 확인한 결과. 최종 자격은 공급기관이 판단한다. */
export type HousingAssessment = { status: AssessmentStatus; items: AssessmentItem[] };

/** 목록과 첫 화면에 쓰는 공고 한 건. 정리된 상세가 있으면 그 값을 먼저 쓴다. */
export type HousingNoticeSummary = {
  slug: string;
  title: string;
  kind: MyhomeKind;
  supplier: string;
  supplyType: string;
  /** '시도|시군구' 또는 '시도' */
  regions: string[];
  announceDate: string | null;
  tenure: HousingTenure | null;
  targetGroups: HousingTarget[];
  applicationStatus: ApplicationStatus;
  opensAt: number | null;
  closesAt: number | null;
  organized: boolean;
  assessment?: HousingAssessment;
};
