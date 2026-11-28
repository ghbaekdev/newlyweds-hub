import notices from '../../../data/myhome-notices.json' with { type: 'json' };
import type { MyhomeNoticeDetail } from './myhomeNoticeDetails';

type IncomeTable = Readonly<Record<number, readonly number[]>>;

export type HousingNoticeRuleSet = {
  slug: string;
  pdfUrl: string;
  pdfHash: string;
  asOf: string;
  periods: MyhomeNoticeDetail['applicationPeriods'];
  regions: readonly string[];
  assetCaps: readonly number[];
  income: IncomeTable;
} & (
  | {
      kind: 'rental';
      carCaps: readonly number[];
      marriageFrom: string;
    }
  | {
      kind: 'sale';
      marriageFrom: string;
      priorityMarriageFrom: string;
      regionalAllocations: readonly { code: string; label: string; share: number }[];
    }
);

const [rent, sale] = notices;

export const housingNoticeRules: Partial<Record<string, HousingNoticeRuleSet>> = {
  [rent.slug]: {
    kind: 'rental',
    slug: rent.slug,
    asOf: rent.eligibilityAsOf,
    pdfUrl: rent.source.pdfUrl,
    pdfHash: 'e74cbd508350af6334be29d8c8b2635040f78e68fba5b51f4d92ca754cac93c6',
    periods: rent.applicationPeriods,
    regions: [
      '가평군',
      '고양시',
      '구리시',
      '김포시',
      '남양주시',
      '양주시',
      '의정부시',
      '파주시',
    ].map((district) => `경기도 ${district}`),
    marriageFrom: '2019-11-19',
    assetCaps: [345_000_000, 379_000_000, 413_000_000],
    carCaps: [45_420_000, 49_960_000, 54_510_000],
    income: Object.fromEntries(
      rent.selection.income.rows.map((row) => [
        row.basePercent,
        Object.values(row.maximumMonthlyIncomeKrwByHouseholdSize),
      ]),
    ),
  },
  [sale.slug]: {
    kind: 'sale',
    slug: sale.slug,
    asOf: sale.eligibilityAsOf,
    pdfUrl: sale.source.pdfUrl,
    pdfHash: 'a8f9f4511ae2db83267f03ea5a1201789f33153e1aa8984db534fd410baa0553',
    periods: sale.applicationPeriods,
    regions: ['경기도 안산시'],
    marriageFrom: '2019-10-30',
    priorityMarriageFrom: '2024-10-30',
    regionalAllocations: [
      {
        code: 'ansan',
        label: '안산시 1년 이상 또는 국방부 추천 25년 이상 장기복무 예외',
        share: 30,
      },
      { code: 'gyeonggi', label: '경기도 6개월 이상', share: 20 },
      { code: 'metro', label: '기타 수도권 또는 10년 이상 장기복무 예외', share: 50 },
    ],
    assetCaps: [362_000_000, 397_000_000, 431_000_000],
    // LH 원문 14쪽 표 5·6. 각 행은 3인 이하부터 8인까지.
    income: {
      70: [5273634, 6161541, 6528890, 6934384, 7339879, 7745373],
      80: [6027010, 7041762, 7461588, 7925010, 8388433, 8851855],
      90: [6780387, 7921982, 8394287, 8915637, 9436987, 9958337],
      100: [7533763, 8802202, 9326985, 9906263, 10485541, 11064819],
      110: [8287139, 9682422, 10259684, 10896889, 11534095, 12171301],
      120: [9040516, 10562642, 11192582, 11887516, 12582549, 13277783],
      130: [9793892, 11442863, 12125081, 12878142, 13631203, 14384265],
      140: [10547268, 12323083, 13057779, 13868768, 14679757, 15490747],
      150: [11300645, 13203303, 13990468, 14859395, 15728312, 16578429],
      160: [12054021, 14083523, 14923176, 15850021, 16776686, 17703710],
      200: [15067526, 17604404, 18653970, 19812526, 20971082, 22129638],
      210: [15820902, 18484624, 19586669, 20803152, 22019636, 23236120],
      220: [16574279, 19364844, 20519367, 21793779, 23068602, 24342602],
    },
  },
};
