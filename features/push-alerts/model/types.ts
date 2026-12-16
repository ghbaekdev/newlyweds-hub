import type { AlertKind } from '@/entities/push-alerts/model/types';

/** 한 사람의 눈으로 본 공고 하나. 날짜는 한국 날짜 YYYY-MM-DD */
export type AlertNotice = {
  key: string;
  href: string;
  title: string;
  opensOn: string | null;
  closesOn: string | null;
  winnersOn: string | null;
  announcedOn: string | null;
  saved: boolean;
  matches: boolean;
  /** 정정 확인 중이면 날짜가 정정 전 값일 수 있다 */
  datesReliable: boolean;
  /** 임대는 지금 원문의 상세가 정리됐는지. 분양은 항상 true */
  detailReady: boolean;
};

export type PlannedItem = { key: string; targetOn: string; notice: AlertNotice };

/** 알림 한 통. 같은 종류의 공고를 묶는다. */
export type PlannedAlert = { kind: AlertKind; items: PlannedItem[] };
