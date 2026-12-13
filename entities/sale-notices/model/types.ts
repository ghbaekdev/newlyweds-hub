export const SaleKind = {
  PRIVATE: '민영',
  PUBLIC: '공공분양',
  NEWLYWED_TOWN: '신혼희망타운',
} as const;
export type SaleKind = (typeof SaleKind)[keyof typeof SaleKind];

/** 같은 시·군, 경기도의 다른 시·군, 그 밖의 지역 */
export const ResidenceArea = {
  LOCAL: '해당지역',
  GYEONGGI: '기타경기',
  OTHER: '기타지역',
} as const;
export type ResidenceArea = (typeof ResidenceArea)[keyof typeof ResidenceArea];

/** YYYY-MM-DD */
export type SalePeriod = { startsOn: string; endsOn: string };
export type SaleRankPeriod = SalePeriod & { area: ResidenceArea };

export type SaleHouseType = {
  name: string;
  supplyAreaM2: number | null;
  topPriceManwon: number | null;
  generalUnits: number;
  specialUnits: number;
  newlywedUnits: number;
  newbornUnits: number;
};

export type SpecialDemand = { units: number; applicants: number };
/** 경쟁률, 또는 모자란 세대수 */
export type SaleRate = { ratio: number } | { shortBy: number };

export type SaleCompetition = {
  newlywed: SpecialDemand | null;
  newborn: SpecialDemand | null;
  /** 일반공급 1순위 */
  general: { houseType: string; area: ResidenceArea; rate: SaleRate }[];
  /** 당첨가점 */
  scores: {
    houseType: string;
    area: ResidenceArea;
    min: number | null;
    average: number | null;
    max: number | null;
  }[];
};

/** 청약홈 APT 공고 한 건 */
export type SaleNotice = {
  id: string;
  title: string;
  kind: SaleKind;
  /** '시도|시군구' 또는 '시도' */
  region: string;
  /** '경북 영주시 가흥동' */
  location: string;
  address: string;
  totalUnits: number;
  announceDate: string;
  application: SalePeriod;
  special: SalePeriod | null;
  firstRank: SaleRankPeriod[];
  secondRank: SaleRankPeriod[];
  winnersOn: string | null;
  contract: SalePeriod | null;
  /** YYYY-MM */
  moveInMonth: string | null;
  houseTypes: SaleHouseType[];
  competition: SaleCompetition | null;
  developer: string;
  builder: string | null;
  phone: string | null;
  regulations: string[];
  url: string;
  /** 같은 공고인 카탈로그 공고. 첫 번째가 대표다. */
  catalogSlugs: string[];
};

export type SaleSnapshot = { fetchedAt: string; notices: SaleNotice[] };

/** 청약홈 응답 한 줄 */
export type ApplyhomeRow = Record<string, string | number | null>;
