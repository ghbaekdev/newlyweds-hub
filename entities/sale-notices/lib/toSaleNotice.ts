import regions from '../../../data/regions.json' with { type: 'json' };
import type { ApplyhomeRow, SaleNotice, SalePeriod, SaleRankPeriod } from '../model/types';
import { ResidenceArea, SaleKind } from '../model/types.ts';
import { houseTypeName, toCount, toNumber, toText } from './applyhomeValues.ts';
import { parseSaleCompetition } from './parseSaleCompetition.ts';

const districts: Record<string, string[]> = regions;

/** 청약홈의 시·도 약칭 → data/regions.json의 이름 */
export const areaProvinces: Record<string, string> = {
  서울: '서울특별시',
  부산: '부산광역시',
  대구: '대구광역시',
  인천: '인천광역시',
  광주: '전남광주통합특별시',
  대전: '대전광역시',
  울산: '울산광역시',
  세종: '세종특별자치시',
  경기: '경기도',
  강원: '강원특별자치도',
  충북: '충청북도',
  충남: '충청남도',
  전북: '전북특별자치도',
  전남: '전남광주통합특별시',
  경북: '경상북도',
  경남: '경상남도',
  제주: '제주특별자치도',
};

const regulationLabels = {
  PARCPRC_ULS_AT: '분양가상한제',
  MDAT_TRGET_AREA_SECD: '조정대상지역',
  SPECLT_RDN_EARTH_AT: '투기과열지구',
  IMPRMN_BSNS_AT: '정비사업',
  LRSCL_BLDLND_AT: '대규모 택지개발지구',
  PUBLIC_HOUSE_EARTH_AT: '공공주택지구',
  NPLN_PRVOPR_PUBLIC_HOUSE_AT: '수도권 민영 공공주택지구',
};

const NEWLYWED_TOWN_CODE = '10';
const PUBLIC_CODE = '03';
const SALE_CODE = '0';

function saleKind(detail: ApplyhomeRow) {
  if (detail.HOUSE_SECD === NEWLYWED_TOWN_CODE) return SaleKind.NEWLYWED_TOWN;
  return detail.HOUSE_DTL_SECD === PUBLIC_CODE ? SaleKind.PUBLIC : SaleKind.PRIVATE;
}

function place(area: string, address: string) {
  const province = areaProvinces[area];
  if (!province) throw new Error(`모르는 청약홈 공급지역: ${area}`);
  const words = address.split(/\s+/).filter(Boolean);
  if (/(?:도|특별시|광역시|특별자치시)$/.test(words[0] ?? '')) words.shift();
  const city = words[0]?.replace(/특례시$/, '시');
  const district = districts[province].find((name) => name === city);
  return {
    region: district ? `${province}|${district}` : province,
    location: [area, ...words.slice(0, 2).map((word) => word.replace(/,$/, ''))].join(' '),
  };
}

function period(start: unknown, end: unknown): SalePeriod | null {
  const startsOn = toText(start);
  return startsOn ? { startsOn, endsOn: toText(end) ?? startsOn } : null;
}

function rankPeriods(detail: ApplyhomeRow, rank: 1 | 2): SaleRankPeriod[] {
  const areas = [
    ['CRSPAREA', ResidenceArea.LOCAL],
    ['ETC_GG', ResidenceArea.GYEONGGI],
    ['ETC_AREA', ResidenceArea.OTHER],
  ] as const;
  return areas.flatMap(([key, area]) => {
    const dates = period(
      detail[`GNRL_RNK${rank}_${key}_RCPTDE`],
      detail[`GNRL_RNK${rank}_${key}_ENDDE`],
    );
    return dates ? [{ area, ...dates }] : [];
  });
}

type Rows = Parameters<typeof parseSaleCompetition>[0] & { models: ApplyhomeRow[] };

/** 청약홈 응답을 분양 공고로 바꾼다. 임대 공고이거나 공고일·접수일이 없으면 null */
export function toSaleNotice(
  detail: ApplyhomeRow,
  { models, ...results }: Rows,
): SaleNotice | null {
  const application = period(detail.RCEPT_BGNDE, detail.RCEPT_ENDDE);
  const announceDate = toText(detail.RCRIT_PBLANC_DE);
  if (String(detail.RENT_SECD) !== SALE_CODE || !application || !announceDate) return null;

  const address = toText(detail.HSSPLY_ADRES) ?? '';
  return {
    id: String(detail.PBLANC_NO),
    title: toText(detail.HOUSE_NM) ?? '',
    kind: saleKind(detail),
    ...place(String(detail.SUBSCRPT_AREA_CODE_NM), address),
    address,
    totalUnits: toCount(detail.TOT_SUPLY_HSHLDCO),
    announceDate,
    application,
    special: period(detail.SPSPLY_RCEPT_BGNDE, detail.SPSPLY_RCEPT_ENDDE),
    firstRank: rankPeriods(detail, 1),
    secondRank: rankPeriods(detail, 2),
    winnersOn: toText(detail.PRZWNER_PRESNATN_DE),
    contract: period(detail.CNTRCT_CNCLS_BGNDE, detail.CNTRCT_CNCLS_ENDDE),
    moveInMonth: toText(detail.MVN_PREARNGE_YM)?.replace(/^(\d{4})(\d{2})$/, '$1-$2') ?? null,
    houseTypes: models.map((model) => ({
      name: houseTypeName(model.HOUSE_TY),
      supplyAreaM2: toNumber(model.SUPLY_AR),
      topPriceManwon: toNumber(model.LTTOT_TOP_AMOUNT),
      generalUnits: toCount(model.SUPLY_HSHLDCO),
      specialUnits: toCount(model.SPSPLY_HSHLDCO),
      newlywedUnits: toCount(model.NWWDS_HSHLDCO),
      newbornUnits: toCount(model.NWBB_HSHLDCO),
    })),
    competition: parseSaleCompetition(results),
    developer: toText(detail.BSNS_MBY_NM) ?? '',
    builder: toText(detail.CNSTRCT_ENTRPS_NM),
    phone: toText(detail.MDHS_TELNO),
    regulations: Object.entries(regulationLabels).flatMap(([key, label]) =>
      detail[key] === 'Y' ? [label] : [],
    ),
    url: toText(detail.PBLANC_URL) ?? '',
    catalogSlugs: [],
  };
}
