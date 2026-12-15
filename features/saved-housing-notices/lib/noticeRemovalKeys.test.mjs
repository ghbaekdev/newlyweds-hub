import assert from 'node:assert/strict';
import test from 'node:test';

import { MyhomePdfStatus } from '../../../entities/housing-notices/model/myhomeCatalog.ts';
import { toSavedNoticeRows } from '../../../entities/saved-housing-notices/lib/toSavedNoticeRows.ts';
import { noticeRemovalKeys } from './noticeRemovalKeys.ts';

const NOW = Date.parse('2026-12-15T12:00:00+09:00');

const item = (slug, over = {}) => ({
  slug,
  kind: '분양',
  title: `공고 ${slug}`,
  supplier: 'LH',
  supplyType: '분양주택',
  noticeStatus: '',
  regions: ['경기도'],
  announceDate: '2026-12-01',
  startsOn: '2026-12-10',
  endsOn: '2026-12-20',
  pdfStatus: MyhomePdfStatus.PARSED,
  ...over,
});
const sale = (id, catalogSlugs) => ({
  id,
  title: `청약홈 ${id}`,
  kind: '국민',
  location: '경기도',
  application: { startsOn: '2026-12-10', endsOn: '2026-12-20' },
  url: '',
  catalogSlugs,
});
const saved = (slug) => ({
  notice_slug: slug,
  title: `저장 ${slug}`,
  kind: '분양',
  location: '경기도',
});

// sale-1531은 카탈로그에서 빠져 별칭으로만 남았고, lh-50은 원공고가 빠진 모집 번호다.
const catalog = [
  item('lh-61221', { aliases: [{ slug: 'sale-1531' }], recruitmentId: 'lh-50' }),
  item('sale-8', { aliases: [{ slug: 'sale-7' }] }),
  item('rent-2', { kind: '임대', aliases: [{ slug: 'rent-1' }], recruitmentId: 'lh-70' }),
  item('rent-3', { kind: '임대', duplicateOf: 'rent-2' }),
];
const sales = [sale('617', ['lh-61221']), sale('618', [])];

test('카탈로그에서 빠진 별칭으로 저장한 분양도 청약홈 키로 해제한다', () => {
  assert.ok(noticeRemovalKeys('applyhome-617', sales, catalog).includes('sale-1531'));
});

test('원공고가 카탈로그에서 빠진 모집 번호로 저장한 분양도 청약홈 키로 해제한다', () => {
  assert.ok(noticeRemovalKeys('applyhome-617', sales, catalog).includes('lh-50'));
});

test('청약홈 쪽과 카탈로그 쪽 어디서 해제해도 같은 키를 지운다', () => {
  const expected = ['applyhome-617', 'lh-50', 'lh-61221', 'sale-1531'];
  for (const slug of expected)
    assert.deepEqual(noticeRemovalKeys(slug, sales, catalog).toSorted(), expected);
});

test('관심 공고 한 줄을 해제하면 그 줄로 묶인 저장이 모두 지워진다', () => {
  // lh-2는 제목으로 617에 묶이지만 대표 공고 lh-3은 618에 묶인다.
  const crossed = [
    item('lh-1', { title: '안산신길2 B-1블록' }),
    item('lh-2', { title: '[정정공고]안산신길2 B-1블록', duplicateOf: 'lh-3' }),
    item('lh-3', { title: '다른 제목' }),
  ];
  // lh-5는 제목으로 617에 묶이지만 대표 공고 lh-6은 어디에도 묶이지 않는다.
  const halfLinked = [
    item('lh-1', { title: '안산신길2 B-1블록' }),
    item('lh-5', { title: '[정정공고]안산신길2 B-1블록', duplicateOf: 'lh-6' }),
    item('lh-6', { title: '다른 제목', aliases: [{ slug: 'sale-60' }] }),
  ];
  const cases = [
    [
      ['applyhome-617', 'lh-61221', 'sale-1531', 'lh-50', 'sale-7', 'rent-1', 'rent-3', 'lh-70'],
      sales,
      catalog,
      ['applyhome-617', 'sale-8', 'rent-2'],
    ],
    [
      ['applyhome-617', 'applyhome-618', 'lh-1', 'lh-2', 'lh-3'],
      [sale('617', ['lh-1']), sale('618', ['lh-3'])],
      crossed,
      ['applyhome-617', 'applyhome-618'],
    ],
    [
      ['applyhome-617', 'lh-1', 'lh-5', 'lh-6', 'sale-60'],
      [sale('617', ['lh-1'])],
      halfLinked,
      ['applyhome-617', 'lh-6'],
    ],
  ];
  for (const [slugs, caseSales, notices, expectedRows] of cases) {
    const rowsOf = (list) =>
      toSavedNoticeRows(list.map(saved), { notices }, [], NOW, {
        fetchedAt: '',
        notices: caseSales,
      }).map(({ notice_slug }) => notice_slug);
    const rows = rowsOf(slugs);
    assert.deepEqual(rows, expectedRows);
    for (const row of rows) {
      // 같은 줄에 묶이는 저장 slug는 혼자 저장했을 때도 같은 줄이 된다.
      const grouped = slugs.filter((slug) => rowsOf([slug])[0] === row);
      const removed = noticeRemovalKeys(row, caseSales, notices);
      assert.deepEqual(
        grouped.filter((slug) => !removed.includes(slug)),
        [],
        `${row} 줄에 남은 저장`,
      );
      // 해제한 줄은 다시 나타나지 않는다.
      assert.ok(!rowsOf(slugs.filter((slug) => !removed.includes(slug))).includes(row));
    }
  }
});

test('임대와 묶이지 않은 분양은 같은 모집의 slug만 지운다', () => {
  assert.deepEqual(noticeRemovalKeys('rent-2', sales, catalog).toSorted(), [
    'lh-70',
    'rent-1',
    'rent-2',
    'rent-3',
  ]);
  assert.deepEqual(noticeRemovalKeys('sale-8', sales, catalog).toSorted(), ['sale-7', 'sale-8']);
});

test('분양 스냅숏이나 카탈로그를 못 읽어도 받은 slug는 지운다', () => {
  assert.deepEqual(noticeRemovalKeys('applyhome-617', [], catalog), ['applyhome-617']);
  assert.deepEqual(noticeRemovalKeys('applyhome-617', sales, []), ['applyhome-617']);
  assert.deepEqual(noticeRemovalKeys('sale-1531', sales, []), ['sale-1531']);
  assert.deepEqual(noticeRemovalKeys('rent-1', [], []), ['rent-1']);
  // 스냅숏만 못 읽었으면 같은 모집의 slug는 모두 지운다.
  assert.deepEqual(noticeRemovalKeys('sale-1531', [], catalog).toSorted(), [
    'lh-50',
    'lh-61221',
    'sale-1531',
  ]);
});
