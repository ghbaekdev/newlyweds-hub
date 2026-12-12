import type { ApplicationStatus } from '../lib/getApplicationStatus';
import type { HousingTarget, HousingTenure } from './housingDetail';
import type { MyhomeKind } from './types';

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
};
