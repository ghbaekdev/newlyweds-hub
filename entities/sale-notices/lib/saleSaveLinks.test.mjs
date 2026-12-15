import assert from 'node:assert/strict';
import test from 'node:test';

import { saleSaveLinks } from './saleSaveLinks.ts';

const sale = (id, catalogSlugs) => ({ id, catalogSlugs });
const item = (slug, over = {}) => ({
  slug,
  title: `공고 ${slug}`,
  supplier: 'LH',
  regions: ['경기도'],
  announceDate: '2026-12-01',
  ...over,
});
const links = (sales, catalog) => Object.fromEntries(saleSaveLinks(sales, catalog));

test('카탈로그에서 빠진 별칭과 모집 번호도 청약홈 공고에 잇는다', () => {
  const catalog = [
    item('lh-61221', { aliases: [{ slug: 'sale-1531' }], recruitmentId: 'lh-50' }),
    item('sale-8', { aliases: [{ slug: 'sale-7' }] }),
  ];
  assert.deepEqual(links([sale('617', ['lh-61221'])], catalog), {
    'lh-61221': '617',
    'sale-1531': '617',
    'lh-50': '617',
  });
});

test('대표 공고가 다른 청약홈 공고에 묶였으면 대표 공고를 따른다', () => {
  const catalog = [
    item('lh-1', { title: '안산신길2 B-1블록' }),
    item('lh-2', { title: '[정정공고]안산신길2 B-1블록', duplicateOf: 'lh-3' }),
    item('lh-3'),
  ];
  assert.deepEqual(links([sale('617', ['lh-1']), sale('618', ['lh-3'])], catalog), {
    'lh-1': '617',
    'lh-2': '618',
    'lh-3': '618',
  });
});

test('분양이나 카탈로그가 없으면 비어 있다', () => {
  assert.deepEqual(links([], [item('lh-1')]), {});
  assert.deepEqual(links([sale('617', ['lh-1'])], []), {});
});
