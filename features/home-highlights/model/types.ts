export const HighlightSection = { CLOSING: 'closing', OPENING: 'opening', NEW: 'new' } as const;
export type HighlightSection = (typeof HighlightSection)[keyof typeof HighlightSection];

export const HighlightKind = { RENT: '임대', SALE: '분양' } as const;
export type HighlightKind = (typeof HighlightKind)[keyof typeof HighlightKind];

/** 마감 임박·곧 접수 시작으로 보는 기간(일) */
export const HIGHLIGHT_DAYS = 7;
/** 섹션 하나에 보여주는 공고 수 */
export const HIGHLIGHT_LIMIT = 5;

/** 첫 화면의 공고 한 줄 */
export type HomeHighlight = {
  /** 임대는 slug, 분양은 href */
  key: string;
  href: string;
  title: string;
  kind: HighlightKind;
  /** 임대는 공급 유형('행복주택'), 분양은 분양 종류('민영') */
  typeLabel: string;
  /** 임대만 */
  supplier: string | null;
  location: string;
  /** 섹션의 기준 날짜 YYYY-MM-DD: 마감일, 접수 시작일, 공고일 */
  date: string;
  /** 오늘부터 date까지 날 수. 새 공고는 0 이하 */
  days: number;
  /** 신혼 물량 문구. 확인되지 않으면 null */
  newlywed: string | null;
  desiredRegion: boolean;
};

export type HomeHighlightGroup = {
  section: HighlightSection;
  /** HIGHLIGHT_LIMIT건까지 */
  items: HomeHighlight[];
  /** 자르기 전 건수 */
  total: number;
};
