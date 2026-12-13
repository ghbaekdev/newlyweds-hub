import assert from 'node:assert/strict';
import test from 'node:test';

import { parseRate, parseSaleCompetition } from './parseSaleCompetition.ts';

const none = { special: [], rates: [], scores: [] };
const special = (fields) => ({
  NWWDS_NMTW_HSHLDCO: 0,
  CRSPAREA_NWWDS_NMTW_CNT: 0,
  CTPRVN_NWWDS_NMTW_CNT: 0,
  ETC_AREA_NWWDS_NMTW_CNT: 0,
  NWBB_NWBBSHR_HSHLDCO: 0,
  CRSPAREA_NWBB_NWBBSHR_CNT: 0,
  CTPRVN_NWBB_NWBBSHR_CNT: 0,
  ETC_AREA_NWBB_NWBBSHR_CNT: 0,
  ...fields,
});

test('reads a ratio, a shortage and a missing rate', () => {
  assert.deepEqual(parseRate('2.07'), { ratio: 2.07 });
  assert.deepEqual(parseRate('1,234.5'), { ratio: 1234.5 });
  assert.deepEqual(parseRate('(△50)'), { shortBy: 50 });
  assert.equal(parseRate('-'), null);
  assert.equal(parseRate(null), null);
  assert.equal(parseRate(''), null);
});

test('adds the special supply applicants of every area and house type', () => {
  const rows = [
    special({
      NWWDS_NMTW_HSHLDCO: 6,
      CRSPAREA_NWWDS_NMTW_CNT: 68,
      CTPRVN_NWWDS_NMTW_CNT: 94,
      ETC_AREA_NWWDS_NMTW_CNT: 128,
      NWBB_NWBBSHR_HSHLDCO: 16,
      CRSPAREA_NWBB_NWBBSHR_CNT: 49,
      CTPRVN_NWBB_NWBBSHR_CNT: 53,
      ETC_AREA_NWBB_NWBBSHR_CNT: 79,
    }),
    special({ NWWDS_NMTW_HSHLDCO: 4, CRSPAREA_NWWDS_NMTW_CNT: 10 }),
  ];
  const { newlywed, newborn } = parseSaleCompetition({ ...none, special: rows });
  assert.deepEqual(newlywed, { units: 10, applicants: 300 });
  assert.deepEqual(newborn, { units: 16, applicants: 181 });
});

test('keeps first rank rates only', () => {
  const rate = (rank, area, value) => ({
    HOUSE_TY: '084.9772A',
    SUBSCRPT_RANK_CODE: rank,
    RESIDE_SENM: area,
    CMPET_RATE: value,
  });
  const result = parseSaleCompetition({
    ...none,
    rates: [
      rate(1, '해당지역', '2.07'),
      rate(1, '기타지역', '-'),
      rate(1, '기타경기', '(△3)'),
      rate(2, '해당지역', '9.99'),
    ],
  });
  assert.deepEqual(result.general, [
    { houseType: '84.9772A', area: '해당지역', rate: { ratio: 2.07 } },
    { houseType: '84.9772A', area: '기타경기', rate: { shortBy: 3 } },
  ]);
});

test('drops scores that were not published', () => {
  const score = (LWET_SCORE, AVRG_SCORE, TOP_SCORE) => ({
    HOUSE_TY: '084.9772A',
    RESIDE_SENM: '해당지역',
    LWET_SCORE,
    AVRG_SCORE,
    TOP_SCORE,
  });
  const result = parseSaleCompetition({
    ...none,
    scores: [score('32', '39.79', '68'), score('0', '0', '0'), score('-', '-', '-')],
  });
  assert.deepEqual(result.scores, [
    { houseType: '84.9772A', area: '해당지역', min: 32, average: 39.79, max: 68 },
  ]);
});

test('has no competition when nothing was published', () => {
  assert.equal(parseSaleCompetition(none), null);
  assert.equal(parseSaleCompetition({ ...none, special: [special()] }), null);
});
