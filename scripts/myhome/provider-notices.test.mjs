import assert from 'node:assert/strict';
import test from 'node:test';

import {
  fetchLhNotices,
  fetchSocoNotices,
  mergeNotices,
  parseGhBoard,
  parseShBoard,
  parseSocoBoard,
  readApplicationPeriod,
} from './provider-notices.mjs';

test('SH keeps original SH IDs and distinguishes announcement dates from result dates', () => {
  const html = `<table><thead><tr><th>공고명</th></tr></thead><tbody><tr>
    <td>1</td><td>수요자맞춤형</td><td class="txl">금천구 신혼부부 입주자 모집 공고</td>
    <td class="td4">2026-11-19</td><td>2027-01-15</td><td>모집중</td><td>공급부</td>
    <td><a href="https://www.i-sh.co.kr/main/lay2/program/S1T294C295/www/brd/m_241/view.do?seq=313225">바로가기</a></td>
    </tr></tbody></table>`;
  const [notice] = parseShBoard(html, '임대').notices;
  assert.equal(notice.slug, 'sh-313225');
  assert.equal(notice.announceDate, '2026-11-19');
  assert.equal(notice.endsOn, null);
  assert.deepEqual(notice.regions, ['서울특별시 금천구']);
  assert.deepEqual(
    readApplicationPeriod('■ 접수기간 : 2026.11.24.(화) ~ 12.07.(월) 18시까지', '2026-11-19'),
    {
      startsOn: '2026-11-24',
      endsOn: '2026-12-07',
    },
  );
  assert.deepEqual(readApplicationPeriod('신청기간: 2026.11.30. ~ 2025.12.04.', '2026-11-19'), {});
});

test('GH board accepts housing offerings and ignores private sales and result notices', () => {
  const row = (id, title) =>
    `<tr><td>1</td><td>주택</td><td><a href="?mode=view&amp;articleNo=${id}">${title}</a></td><td>공급부</td><td>26.11.25</td></tr>`;
  const html = `<table class="board-list-table"><tbody>
    ${row(12345, '안양냉천 경기행복주택 입주자 모집 공고')}
    ${row(12346, '광교 A17 공공분양주택 입주자 모집공고')}
    ${row(12347, '민영주택 입주자 모집공고')}
    ${row(12348, '행복주택 입주자 모집 결과 발표')}
    </tbody></table>`;
  const { notices } = parseGhBoard(html);
  assert.deepEqual(
    notices.map(({ slug, kind }) => [slug, kind]),
    [
      ['gh-12345', '임대'],
      ['gh-12346', '분양'],
    ],
  );
});

test('LH API reads paginated envelopes and builds a canonical URL with leading zeros', async (t) => {
  let requested = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    const params = new URL(url).searchParams;
    assert.equal(params.get('serviceKey'), 'fake-key');
    assert.equal(params.get('PAN_ST_DT'), '20261101');
    requested++;
    if (params.get('UPP_AIS_TP_CD') !== '39')
      return Response.json([{}, { resHeader: [{ SS_CODE: 'Y' }], dsList: [] }]);
    const page = Number(params.get('PAGE'));
    const size = Number(params.get('PG_SZ'));
    const rows = Array.from({ length: page === 1 ? size : 1 }, (_, index) => ({
      PAN_ID: String((page - 1) * size + index + 1).padStart(10, '0'),
      PAN_NM: '공공분양 모집',
      PAN_DT: '20261119',
      CLSG_DT: '2026.12.04',
      UPP_AIS_TP_CD: '39',
      AIS_TP_CD: '39',
      AIS_TP_CD_NM: '공공분양(신혼희망)',
      CCR_CNNT_SYS_DS_CD: '02',
      ALL_CNT: String(size + 1),
    }));
    return Response.json([{ dsSch: [] }, { resHeader: [{ SS_CODE: 'Y' }], dsList: rows }]);
  });
  const notices = await fetchLhNotices('fake-key', '2026-11-01', '2026-11-29');
  assert.equal(requested, 6);
  assert.equal(notices[0].slug, 'lh-0000000001');
  assert.equal(notices[0].kind, '분양');
  assert.match(notices[0].officialUrl, /panId=0000000001.*mi=1027/);
  assert.equal(notices[0].endsOn, '2026-12-04');
});

test('official dates override Myhome and the existing slug survives subsequent partial runs', () => {
  const officialUrl =
    'https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=0000061068';
  const myhome = {
    slug: 'rent-21549',
    title: '안산 영구임대',
    supplier: 'LH',
    officialUrl,
    startsOn: '2026-11-23',
    endsOn: '2026-12-02',
    regions: ['경기도 안산시'],
  };
  const lh = {
    ...myhome,
    slug: 'lh-0000061068',
    officialSource: 'lh',
    startsOn: null,
    endsOn: '2026-11-25',
    regions: ['경기도'],
  };
  const first = mergeNotices([], [myhome], [lh]);
  assert.equal(first.notices.length, 1);
  assert.equal(first.notices[0].slug, myhome.slug);
  assert.equal(first.notices[0].endsOn, lh.endsOn);
  assert.equal(first.notices[0].startsOn, myhome.startsOn);
  assert.deepEqual(first.notices[0].regions, myhome.regions);
  const second = mergeNotices(first.notices, [myhome], []);
  assert.equal(second.notices[0].endsOn, lh.endsOn);
  const third = mergeNotices([lh], [myhome], [lh]);
  assert.deepEqual(
    third.notices.map(({ slug }) => slug),
    [lh.slug],
  );
});

test('same-ID LH correction invalidates parsed PDF data', () => {
  const officialUrl = 'https://apply.lh.or.kr/view?panId=123';
  const old = {
    slug: 'rent-1',
    title: '원공고',
    officialSource: 'lh',
    officialUrl,
    noticeStatus: '공고중',
    pdfStatus: 'parsed',
    pdfHash: 'old',
  };
  const correction = {
    slug: 'lh-123',
    title: '[정정공고] 원공고',
    officialSource: 'lh',
    officialUrl,
    noticeStatus: '공고중',
  };
  const {
    notices: [notice],
  } = mergeNotices([old], [], [correction]);
  assert.equal(notice.pdfStatus, 'pending');
  assert.equal(notice.pdfHash, undefined);
});

test('an older agency listing cannot overwrite a Myhome slug that moved to another official ID', () => {
  const url = (id) => 'https://apply.lh.or.kr/view?panId=' + id;
  const previous = {
    slug: 'rent-1',
    officialUrl: url(123),
    title: '행복주택 모집',
    officialSource: 'lh',
    aliases: [{ slug: 'lh-123', officialUrl: url(123) }],
  };
  const myhome = { slug: 'rent-1', officialUrl: url(456), title: '[정정공고] 행복주택 모집' };
  const official = [
    { slug: 'lh-456', officialUrl: url(456), title: myhome.title, officialSource: 'lh' },
    { slug: 'lh-123', officialUrl: url(123), title: previous.title, officialSource: 'lh' },
  ];
  const { notices } = mergeNotices([previous], [myhome], official);
  assert.equal(notices.find(({ slug }) => slug === 'rent-1').officialUrl, url(456));
});

test('a shared LH document preserves distinct recruitment scopes and hides a matching Myhome duplicate', () => {
  const officialUrl = 'https://apply.lh.or.kr/view?panId=2015122300021044';
  const overall = {
    slug: 'rent-21564',
    kind: '임대',
    title: '영암,해남지역 국민임대주택 예비입주자 모집',
    officialUrl,
    startsOn: '2026-12-01',
    endsOn: '2026-12-02',
  };
  const complex = {
    ...overall,
    slug: 'rent-21561',
    title: '영암용앙1 국민임대주택 예비입주자 모집',
    startsOn: '2026-11-30',
    endsOn: '2026-11-30',
  };
  const archived = { ...overall, slug: 'rent-1' };
  const correction = {
    ...overall,
    slug: 'lh-2015122300021044',
    officialSource: 'lh',
    supplier: 'LH',
    title: '[정정공고] ' + overall.title,
  };
  const { notices } = mergeNotices([complex, overall, archived], [complex, overall], [correction]);
  assert.equal(notices.find((n) => n.slug === complex.slug).endsOn, '2026-11-30');
  assert.equal(notices.find((n) => n.slug === overall.slug).officialSource, 'lh');
  assert.equal(notices.find((n) => n.slug === archived.slug).duplicateOf, overall.slug);
  assert.equal(notices.filter((n) => !n.duplicateOf).length, 2);
});

test('SH and GH official entries replace matching Myhome entries in the list', () => {
  for (const [source, id, officialUrl] of [
    ['sh', '313225', 'https://www.i-sh.co.kr/view.do?seq=313225'],
    ['gh', '65394', 'https://www.gh.or.kr/gh/announcement-of-salerental001.do?articleNo=65394'],
  ]) {
    const previous = {
      slug: 'rent-1',
      title: '행복주택 모집공고',
      officialUrl,
      kind: '임대',
      pdfStatus: 'manual',
    };
    const duplicate = { ...previous, slug: 'rent-2' };
    const agency = {
      ...previous,
      slug: source + '-' + id,
      officialSource: source,
      supplier: source.toUpperCase(),
    };
    const { notices } = mergeNotices([previous, duplicate], [], [agency]);
    assert.equal(notices.filter((n) => !n.duplicateOf).length, 1);
    assert.equal(notices.find((n) => !n.duplicateOf).supplier, source.toUpperCase());
    assert.equal(notices.find((n) => !n.duplicateOf).pdfStatus, 'pending');
    assert.equal(notices.find((n) => n.slug === duplicate.slug).duplicateOf, previous.slug);
  }
});

test('keeps both incoming source IDs when a verified matching recruitment is folded into one item', () => {
  const shared = {
    title: '신혼부부 행복주택',
    kind: '임대',
    officialUrl: 'https://www.i-sh.co.kr/view?seq=741',
    regions: ['서울'],
  };
  const myhome = { ...shared, slug: 'rent-741' };
  const sh = { ...shared, slug: 'sh-741', officialSource: 'sh' };
  const first = mergeNotices([], [myhome], [sh]).notices;
  assert.equal(first.length, 1);
  assert.deepEqual(
    first[0].aliases.map(({ slug }) => slug),
    ['sh-741'],
  );
  const second = mergeNotices(first, [], [sh]).notices;
  assert.equal(second.length, 1);
  assert.equal(second[0].slug, 'rent-741');
  assert.equal(second[0].aliases[0].officialUrl, shared.officialUrl);
});

const socoRow = (fields) => ({
  boardId: 6944,
  nttSj: '[민간임대] 숭곡초교역(예정) 성북펠릭스 추가모집공고',
  optn1: '2026-12-17',
  optn2: '2',
  optn3: '꿈꾸는 이상(주)',
  optn4: '2026-12-21',
  gubunCd: '17',
  delAt: 'N',
  content:
    '<p>■청약신청 : ‘26. 12. 21. (월) 00:00 ~ 12. 22. (화) 23:00</p><p>■계약 : ‘27. 1. 5.</p>',
  ...fields,
});
const socoBody = (rows, totPage = 1) => ({ pagingInfo: { totPage }, resultList: rows });

test('youth safe housing board rows become rental notices with the period from the body', () => {
  const [notice] = parseSocoBoard(socoBody([socoRow()])).notices;
  assert.deepEqual(notice, {
    slug: 'soco-6944',
    officialSource: 'soco',
    startsOn: '2026-12-21',
    endsOn: '2026-12-22',
    noticeStatus: '',
    kind: '임대',
    title: '[민간임대] 숭곡초교역(예정) 성북펠릭스 추가모집공고',
    supplier: '꿈꾸는 이상(주)',
    supplyType: '청년안심주택(민간임대)',
    regions: ['서울특별시 성북구'],
    announceDate: '2026-12-17',
    officialUrl: 'https://soco.seoul.go.kr/youth/bbs/BMSR00015/view.do?boardId=6944&menuNo=400008',
  });
});

test('youth safe housing periods follow every wording the board uses', () => {
  const period = (content) => {
    const [{ startsOn, endsOn }] = parseSocoBoard(socoBody([socoRow({ content })])).notices;
    return [startsOn, endsOn];
  };
  assert.deepEqual(
    period('<p>■청약신청 : ‘26. 12. 21. (월) 10:00 ~ 23:00</p><p>■발표 : 12. 22.</p>'),
    ['2026-12-21', '2026-12-21'],
  );
  assert.deepEqual(period('■청약신청 : ‘26. 10. 09. (금) ~ 10.12. (월) 00:00 ~ 23:00'), [
    '2026-10-09',
    '2026-10-12',
  ]);
  assert.deepEqual(period('■청약신청 : ‘26. 10. 12. (월) ~ ‘26. 10. 14. (수) 00:00 ~ 23:00'), [
    '2026-10-12',
    '2026-10-14',
  ]);
  assert.deepEqual(period('청약 접수일 : 2026. 08. 11. (화 ) 10:00 ~ 2026. 08. 13. (목 ) 17:00'), [
    '2026-08-11',
    '2026-08-13',
  ]);
  assert.deepEqual(period('■청약신청 : ‘26. 12. 30. (수) 10:00 ~ 1. 2. (토) 23:00'), [
    '2026-12-30',
    '2027-01-02',
  ]);
  assert.deepEqual(period('청약 신청을 받습니다.'), ['2026-12-21', '2026-12-21']);
});

test('youth safe housing falls back to the address for the district and rejects a changed response', () => {
  const regions = (fields) => parseSocoBoard(socoBody([socoRow(fields)])).notices[0].regions;
  const content = '<p>■주택위치 : 서울특별시 구로구 경인로 1 (1호선 개봉역)</p>';
  assert.deepEqual(regions({ gubunCd: null, content }), ['서울특별시 구로구']);
  assert.deepEqual(regions({ gubunCd: null }), ['서울특별시']);
  assert.throws(() => parseSocoBoard({ resultList: [] }), /목록을 찾을 수 없습니다/);
  assert.throws(() => parseSocoBoard(socoBody([socoRow({ optn1: null })])), /공고일/);
});

test('youth safe housing pages are read until every row is older than the window', async (t) => {
  const pages = [];
  t.mock.method(globalThis, 'fetch', async (url, { method, body }) => {
    assert.equal(method, 'POST');
    const page = Number(body.get('pageIndex'));
    pages.push(page);
    return Response.json(
      socoBody([socoRow({ boardId: page, optn1: page < 3 ? '2026-12-17' : '2026-05-01' })], 9),
    );
  });
  const notices = await fetchSocoNotices('2026-06-01');
  assert.deepEqual(pages, [1, 2, 3]);
  assert.deepEqual(
    notices.map(({ slug }) => slug),
    ['soco-1', 'soco-2'],
  );
});

test('SH keeps one item when the same public youth safe housing round is on both boards', () => {
  const soco = (boardId, nttSj, optn2 = '1') =>
    parseSocoBoard(socoBody([socoRow({ boardId, nttSj, optn2 })])).notices[0];
  const second = soco(1, '[공공임대] 2026년 2차 청년안심주택 모집공고');
  const third = soco(2, '[공공임대] 2026년 3차 청년안심주택 모집공고');
  const tower = soco(3, '[민간임대] 상봉역 상봉생활 추가모집공고', '2');
  const sh = {
    slug: 'sh-9',
    officialSource: 'sh',
    kind: '임대',
    supplier: 'SH',
    title: '2026년 2차 청년안심주택(2026. 7. 31. 공고) 입주자 모집공고',
    officialUrl: 'https://www.i-sh.co.kr/view.do?seq=9',
    regions: ['서울특별시'],
  };
  const first = mergeNotices([], [], [sh, second, third, tower]).notices;
  const again = mergeNotices(first, [], [sh, second, third, tower]).notices;
  for (const notices of [first, again])
    assert.deepEqual(
      notices.map(({ slug, duplicateOf }) => [slug, duplicateOf]),
      [
        ['sh-9', undefined],
        ['soco-1', 'sh-9'],
        ['soco-2', undefined],
        ['soco-3', undefined],
      ],
    );
  assert.equal(first.find(({ slug }) => slug === 'soco-3').pdfStatus, 'pending');
});
