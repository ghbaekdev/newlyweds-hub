/** Muse가 공고문을 읽고 제출하는 결과의 규격. 작업 지시문은 ../data/muse-task.md */

/** 선언한 순서가 화면과 검사에서 쓰는 섹션 순서다. */
export const HousingSectionId = {
  OVERVIEW: 'overview',
  UNITS: 'units',
  COSTS: 'costs',
  ELIGIBILITY: 'eligibility',
  INCOME_ASSETS: 'incomeAssets',
  SELECTION: 'selection',
  PITFALLS: 'pitfalls',
  SCHEDULE: 'schedule',
  HOW_TO_APPLY: 'howToApply',
  DOCUMENTS: 'documents',
  MOVE_IN: 'moveIn',
  RESIDENCE_PERIOD: 'residencePeriod',
  NOTES: 'notes',
  CONTACT: 'contact',
} as const;
export type HousingSectionId = (typeof HousingSectionId)[keyof typeof HousingSectionId];

export const HousingTenure = { MONTHLY: '월세', JEONSE: '전세', SALE: '분양' } as const;
export type HousingTenure = (typeof HousingTenure)[keyof typeof HousingTenure];

export const HousingTarget = {
  GENERAL: '일반',
  YOUTH: '청년',
  STUDENT: '대학생',
  NEWLYWED: '신혼부부',
  NEWBORN: '신생아가구',
  ENGAGED: '예비신혼부부',
  SINGLE_PARENT: '한부모가족',
  MULTI_CHILD: '다자녀',
  SENIOR: '고령자',
  DISABLED: '장애인',
  LOW_INCOME: '수급자·차상위',
  CARE_LEAVER: '자립준비청년',
  OTHER: '기타',
} as const;
export type HousingTarget = (typeof HousingTarget)[keyof typeof HousingTarget];

export const ApplicationMethod = { ONLINE: '온라인', VISIT: '방문', MAIL: '우편' } as const;
export type ApplicationMethod = (typeof ApplicationMethod)[keyof typeof ApplicationMethod];

export const IncomeBasis = {
  URBAN_WORKER: '도시근로자 월평균소득',
  MEDIAN: '기준 중위소득',
} as const;
export type IncomeBasis = (typeof IncomeBasis)[keyof typeof IncomeBasis];

export const HousingBlockType = {
  TEXT: 'text',
  LIST: 'list',
  TABLE: 'table',
  STEPS: 'steps',
} as const;

/** PDF는 물리적 쪽 번호(첫 장이 1), 엑셀은 시트 이름으로 근거를 가리킨다. */
export type HousingSource = { documentHash: string; page?: number; sheet?: string };

export type HousingBlock = { source?: HousingSource } & (
  | { type: typeof HousingBlockType.TEXT; text: string }
  | { type: typeof HousingBlockType.LIST; items: string[] }
  | {
      type: typeof HousingBlockType.TABLE;
      caption?: string | null;
      headers: string[];
      rows: string[][];
    }
  | {
      type: typeof HousingBlockType.STEPS;
      items: { label: string; when: string; how?: string | null }[];
    }
);

export type HousingSection = {
  id: HousingSectionId;
  title: string;
  source: HousingSource;
  blocks: HousingBlock[];
};

/** 조건 검색용 값. 금액은 원 단위이고, 공고문에서 분명하지 않으면 null이다. */
export type HousingFacts = {
  tenure: HousingTenure;
  regions: { sido: string; sigungu: string | null }[];
  targetGroups: HousingTarget[];
  /** 한국 시각 YYYY-MM-DD 또는 YYYY-MM-DDTHH:mm */
  application: { opensAt: string | null; closesAt: string | null; methods: ApplicationMethod[] };
  recruitUnits: number | null;
  homelessRequired: boolean | null;
  subscriptionAccount: { required: boolean | null; minPayments: number | null };
  income: {
    label: string;
    /** 소득 기준이 없는 공급 유형이면 percent·basis·금액이 모두 null */
    percent: number | null;
    basis: IncomeBasis | null;
    monthlyLimitKrwByHouseholdSize: Record<string, number> | null;
    source: HousingSource;
  }[];
  assets: {
    label: string;
    totalAssetsKrw: number | null;
    carKrw: number | null;
    source: HousingSource;
  }[];
  /** 아래 세 값은 요건이 없으면 null, 요건은 있지만 확정하지 못하면 안쪽 값이 null이다. */
  ageRange: { min: number | null; max: number | null } | null;
  marriage: {
    maxYears: number | null;
    includesEngaged: boolean | null;
    unmarriedRequired?: boolean | null;
  } | null;
  residency: { regions: string[]; note: string | null } | null;
  costs: {
    depositMinKrw: number | null;
    depositMaxKrw: number | null;
    monthlyRentMinKrw: number | null;
    monthlyRentMaxKrw: number | null;
    salePriceMinKrw: number | null;
    salePriceMaxKrw: number | null;
  };
  exclusiveAreaM2: { min: number | null; max: number | null };
};

/**
 * 이 규격 버전보다 낮은 상세는 다시 정리한다.
 * 2: `locations` 추가. 3: 이유 없이 비운 `locations`를 받지 않는다(2로 비워 게시된 상세를 다시 정리).
 */
export const HOUSING_DETAIL_SCHEMA = 3;

/** 주소(`locations`)가 이 수를 넘으면 모든 위치의 `units`를 `[]`로 비워도 된다. 위치당 `units` 수의 상한이 아니다. */
export const HOUSING_LOCATION_UNIT_LIMIT = 300;

export type HousingLocationUnit = {
  /** 공고문의 공급 유형 이름 그대로. 구분이 없으면 '일반' */
  supplyType: string;
  /** 공고문의 주택형 이름 그대로. '20A', '59B' */
  houseType: string;
  exclusiveAreaM2: number | null;
  /** 이 주소·공급 유형·주택형의 모집 호수 */
  count: number | null;
  depositKrw: number | null;
  monthlyRentKrw: number | null;
  salePriceKrw: number | null;
};

export type HousingLocation = {
  /** 단지·건물 이름. 이름이 없으면 주소의 동·번지 */
  name: string;
  /** 시도부터 적은 주소 */
  address: string;
  units: HousingLocationUnit[];
  source: HousingSource;
};

export type HousingDetail = {
  slug: string;
  documentHash: string;
  startedAt: string;
  finishedAt: string;
  summary: string[];
  sections: HousingSection[];
  facts: HousingFacts;
  locations: HousingLocation[];
  unresolved: string[];
};
