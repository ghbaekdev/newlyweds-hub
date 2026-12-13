import type {
  ApplyhomeRow,
  ResidenceArea,
  SaleCompetition,
  SaleRate,
  SpecialDemand,
} from '../model/types';
import { houseTypeName, toCount, toNumber } from './applyhomeValues.ts';

type Rows = { special: ApplyhomeRow[]; rates: ApplyhomeRow[]; scores: ApplyhomeRow[] };

const FIRST_RANK = 1;

export function parseRate(value: unknown): SaleRate | null {
  const shortage = String(value ?? '').match(/^\(△([\d,]+)\)$/);
  if (shortage) return { shortBy: toCount(shortage[1]) };
  const ratio = toNumber(value);
  return ratio === null ? null : { ratio };
}

function demand(rows: ApplyhomeRow[], unitsKey: string, applicantKeys: string[]) {
  const sum = (keys: string[]) =>
    rows.reduce(
      (total, row) => total + keys.reduce((count, key) => count + toCount(row[key]), 0),
      0,
    );
  const result: SpecialDemand = { units: sum([unitsKey]), applicants: sum(applicantKeys) };
  return result.units ? result : null;
}

/** 0점은 집계하지 않았다는 뜻이다. */
const score = (value: unknown) => toNumber(value) || null;

/** 접수가 끝난 뒤 나오는 특별공급 접수, 1순위 경쟁률, 당첨가점. 나온 값이 없으면 null */
export function parseSaleCompetition({ special, rates, scores }: Rows): SaleCompetition | null {
  const competition: SaleCompetition = {
    newlywed: demand(special, 'NWWDS_NMTW_HSHLDCO', [
      'CRSPAREA_NWWDS_NMTW_CNT',
      'CTPRVN_NWWDS_NMTW_CNT',
      'ETC_AREA_NWWDS_NMTW_CNT',
    ]),
    newborn: demand(special, 'NWBB_NWBBSHR_HSHLDCO', [
      'CRSPAREA_NWBB_NWBBSHR_CNT',
      'CTPRVN_NWBB_NWBBSHR_CNT',
      'ETC_AREA_NWBB_NWBBSHR_CNT',
    ]),
    general: rates.flatMap((row) => {
      const rate = Number(row.SUBSCRPT_RANK_CODE) === FIRST_RANK && parseRate(row.CMPET_RATE);
      return rate
        ? [
            {
              houseType: houseTypeName(row.HOUSE_TY),
              area: row.RESIDE_SENM as ResidenceArea,
              rate,
            },
          ]
        : [];
    }),
    scores: scores.flatMap((row) => {
      const min = score(row.LWET_SCORE);
      const average = score(row.AVRG_SCORE);
      const max = score(row.TOP_SCORE);
      return (min ?? average ?? max)
        ? [
            {
              houseType: houseTypeName(row.HOUSE_TY),
              area: row.RESIDE_SENM as ResidenceArea,
              min,
              average,
              max,
            },
          ]
        : [];
    }),
  };
  const published =
    competition.newlywed ||
    competition.newborn ||
    competition.general.length ||
    competition.scores.length;
  return published ? competition : null;
}
