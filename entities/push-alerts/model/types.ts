export const AlertKind = {
  OPENS: 'opens',
  CLOSES: 'closes',
  WINNERS: 'winners',
  MATCHES: 'matches',
} as const;
export type AlertKind = (typeof AlertKind)[keyof typeof AlertKind];

export type AlertSettings = Record<AlertKind, boolean> & {
  /** 새 공고 알림을 켠 한국 날짜. 이날부터 게시된 공고만 알린다. */
  matches_enabled_on: string;
};

/** 알림을 켠 브라우저 하나 */
export type PushDevice = { endpoint: string; p256dh: string; auth: string };

export type SentAlert = {
  notice_slug: string;
  kind: AlertKind;
  /** 알림이 가리키는 날(접수 시작일, 마감일, 발표일). 새 공고는 MATCH_TARGET_ON */
  target_on: string;
  sent_at: string;
};

/** 새 공고 알림은 가리키는 날이 없어 고정값을 쓴다. */
export const MATCH_TARGET_ON = '1970-01-01';
