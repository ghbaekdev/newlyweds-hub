import type { ApplicationStatus } from '../../housing-notices/model/applicationStatus';
import type { SaleStatus } from '../../sale-notices/model/types';
import type { SavedHousingNotice } from './types';

/** 저장한 공고를 지금 공고와 맞춰 보지 못했을 때의 상태 */
export const SavedNoticeStatus = {
  CANCELLED: '취소',
  NEEDS_CHECK: '확인 필요',
} as const;
export type SavedNoticeStatus = (typeof SavedNoticeStatus)[keyof typeof SavedNoticeStatus];

export const SavedNoticeCorrection = {
  PENDING: '정정 내용 확인 중',
  CORRECTED: '정정됨',
} as const;
export type SavedNoticeCorrection =
  (typeof SavedNoticeCorrection)[keyof typeof SavedNoticeCorrection];

/** 마이페이지 저장 공고 한 줄 */
export type SavedNoticeRow = SavedHousingNotice & {
  status: ApplicationStatus | SaleStatus | SavedNoticeStatus;
  /** 공공임대·공공분양, 청약홈 분양은 민영·공공분양·신혼희망타운 */
  kindLabel: string;
  detailHref?: string;
  correction?: SavedNoticeCorrection;
  /** 저장한 뒤 원문이 바뀌었는지 */
  changed: boolean;
};
