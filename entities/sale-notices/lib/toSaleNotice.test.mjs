import assert from 'node:assert/strict';
import test from 'node:test';

import regions from '../../../data/regions.json' with { type: 'json' };
import { areaProvinces, toSaleNotice } from './toSaleNotice.ts';

const detail = (fields) => ({
  PBLANC_NO: '2026000589',
  HOUSE_NM: '트리븐 가흥',
  HOUSE_SECD: '01',
  HOUSE_DTL_SECD: '01',
  RENT_SECD: '0',
  SUBSCRPT_AREA_CODE_NM: '경북',
  HSSPLY_ADRES: '경상북도 영주시 가흥동 1059-10 일원',
  TOT_SUPLY_HSHLDCO: 765,
  RCRIT_PBLANC_DE: '2026-11-20',
  RCEPT_BGNDE: '2026-12-02',
  RCEPT_ENDDE: '2026-12-04',
  SPSPLY_RCEPT_BGNDE: '2026-12-02',
  SPSPLY_RCEPT_ENDDE: '2026-12-02',
  GNRL_RNK1_CRSPAREA_RCPTDE: '2026-12-03',
  GNRL_RNK1_CRSPAREA_ENDDE: '2026-12-03',
  GNRL_RNK1_ETC_GG_RCPTDE: null,
  GNRL_RNK1_ETC_GG_ENDDE: null,
  GNRL_RNK1_ETC_AREA_RCPTDE: '2026-12-03',
  GNRL_RNK1_ETC_AREA_ENDDE: '2026-12-03',
  GNRL_RNK2_CRSPAREA_RCPTDE: '2026-12-04',
  GNRL_RNK2_CRSPAREA_ENDDE: '2026-12-04',
  GNRL_RNK2_ETC_GG_RCPTDE: null,
  GNRL_RNK2_ETC_GG_ENDDE: null,
  GNRL_RNK2_ETC_AREA_RCPTDE: '2026-12-04',
  GNRL_RNK2_ETC_AREA_ENDDE: '2026-12-04',
  PRZWNER_PRESNATN_DE: '2026-12-10',
  CNTRCT_CNCLS_BGNDE: '2026-12-21',
  CNTRCT_CNCLS_ENDDE: '2026-12-23',
  MVN_PREARNGE_YM: '203004',
  BSNS_MBY_NM: '시행사',
  CNSTRCT_ENTRPS_NM: null,
  MDHS_TELNO: '16001004',
  PBLANC_URL: 'https://www.applyhome.co.kr/notice',
  PARCPRC_ULS_AT: 'Y',
  MDAT_TRGET_AREA_SECD: 'N',
  PUBLIC_HOUSE_EARTH_AT: 'Y',
  ...fields,
});
const model = (fields) => ({
  HOUSE_TY: '084.9772A',
  SUPLY_AR: '109.1454',
  LTTOT_TOP_AMOUNT: '52700',
  SUPLY_HSHLDCO: 136,
  SPSPLY_HSHLDCO: 165,
  NWWDS_HSHLDCO: 45,
  NWBB_HSHLDCO: 30,
  ...fields,
});
const convert = (fields, models = [model()]) =>
  toSaleNotice(detail(fields), { models, special: [], rates: [], scores: [] });

test('turns an Applyhome notice into a sale notice', () => {
  const day = (value) => ({ startsOn: value, endsOn: value });
  assert.deepEqual(convert(), {
    id: '2026000589',
    title: '트리븐 가흥',
    kind: '민영',
    region: '경상북도|영주시',
    location: '경북 영주시 가흥동',
    address: '경상북도 영주시 가흥동 1059-10 일원',
    totalUnits: 765,
    announceDate: '2026-11-20',
    application: { startsOn: '2026-12-02', endsOn: '2026-12-04' },
    special: day('2026-12-02'),
    firstRank: [
      { area: '해당지역', ...day('2026-12-03') },
      { area: '기타지역', ...day('2026-12-03') },
    ],
    secondRank: [
      { area: '해당지역', ...day('2026-12-04') },
      { area: '기타지역', ...day('2026-12-04') },
    ],
    winnersOn: '2026-12-10',
    contract: { startsOn: '2026-12-21', endsOn: '2026-12-23' },
    moveInMonth: '2030-04',
    houseTypes: [
      {
        name: '84.9772A',
        supplyAreaM2: 109.1454,
        topPriceManwon: 52700,
        generalUnits: 136,
        specialUnits: 165,
        newlywedUnits: 45,
        newbornUnits: 30,
      },
    ],
    competition: null,
    developer: '시행사',
    builder: null,
    phone: '16001004',
    regulations: ['분양가상한제', '공공주택지구'],
    url: 'https://www.applyhome.co.kr/notice',
    catalogSlugs: [],
  });
});

test('tells newlywed towns, public and private sales apart and skips rentals', () => {
  assert.equal(convert({ HOUSE_SECD: '10', HOUSE_DTL_SECD: '03' }).kind, '신혼희망타운');
  assert.equal(convert({ HOUSE_DTL_SECD: '03' }).kind, '공공분양');
  assert.equal(convert({ RENT_SECD: '1' }), null);
});

test('finds the province and district of an address', () => {
  const place = (area, address) => {
    const { region, location } = convert({ SUBSCRPT_AREA_CODE_NM: area, HSSPLY_ADRES: address });
    return [region, location];
  };
  assert.deepEqual(place('경기', '경기도 시흥시 거모동, 군자동 일원 A-10블록'), [
    '경기도|시흥시',
    '경기 시흥시 거모동',
  ]);
  assert.deepEqual(place('경기', '경기도 부천시 소사구 소사본동 277-30번지'), [
    '경기도|부천시',
    '경기 부천시 소사구',
  ]);
  assert.equal(place('경기', '경기도 화성특례시 동탄구 반송동 99번지')[0], '경기도|화성시');
  assert.equal(place('세종', '세종특별자치시 합강동 산74-1번지')[0], '세종특별자치시');
  assert.ok(place('광주', '광주광역시 북구 운암동 1')[0].startsWith('전남광주통합특별시'));
  assert.ok(place('전남', '전라남도 순천시 조례동 1')[0].startsWith('전남광주통합특별시'));
});

test('knows every province and refuses an unknown one', () => {
  assert.deepEqual(new Set(Object.values(areaProvinces)), new Set(Object.keys(regions)));
  assert.equal(Object.keys(areaProvinces).length, 17);
  assert.throws(() => convert({ SUBSCRPT_AREA_CODE_NM: '어딘가' }), /어딘가/);
});

test('leaves missing schedules and prices empty', () => {
  const notice = convert({ SPSPLY_RCEPT_BGNDE: null, SPSPLY_RCEPT_ENDDE: '' }, [
    model({ LTTOT_TOP_AMOUNT: '52,700' }),
    model({ LTTOT_TOP_AMOUNT: null, SUPLY_AR: '' }),
  ]);
  assert.equal(notice.special, null);
  assert.deepEqual(
    notice.houseTypes.map((type) => [type.topPriceManwon, type.supplyAreaM2]),
    [
      [52700, 109.1454],
      [null, null],
    ],
  );
});
