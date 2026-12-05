import assert from 'node:assert/strict';
import test from 'node:test';

import { mergePublishedDetail, toPublishedDetail } from './publish-detail.mjs';

test('publishes reviewed fields with correct document-local proof links', () => {
  const pdfUrl = 'https://apply.lh.or.kr/official.pdf';
  const sheet = 'https://apply.lh.or.kr/units.xlsx';
  const approved = {
    slug: 'rent-1',
    pdfUrl,
    pdfHash: 'a'.repeat(64),
    sources: [{ pdfUrl }, { pdfUrl: sheet, pdfHash: 'b'.repeat(64), format: 'xlsx' }],
    sourceLocations: {
      2: { url: pdfUrl, page: 2 },
      6: { url: sheet, locator: '주택목록 (행 6–14)' },
    },
    fields: {
      overview: [{ label: '소재지', value: '의왕시', page: 2 }],
      rent: [{ unit: '55A', condition: '기본', depositKrw: 1, monthlyRentKrw: 2, page: 6 }],
      schedule: [{ label: '검토되지 않은 일정', page: 2 }],
    },
    reviews: { overview: {}, rent: {} },
  };
  const result = toPublishedDetail(approved);
  assert.deepEqual(Object.keys(result.sections), ['overview', 'rent']);
  assert.equal(result.sections.overview.rows[0].source.href, pdfUrl + '#page=2');
  assert.deepEqual(result.sections.rent.rows[0].source, {
    href: sheet,
    label: '주택목록 (행 6–14)',
  });
  assert.deepEqual(result.annexes, [{ pdfUrl: sheet, pdfHash: 'b'.repeat(64), format: 'xlsx' }]);
});

test('promotion replaces the current fields, discards rejected fields, and isolates revisions', () => {
  const source = { pdfUrl: 'https://apply.lh.or.kr/official.pdf', pdfHash: 'old', annexes: [] };
  const previous = { ...source, sections: { overview: 1, rentTerms: 2, documents: 3 } };
  const detail = { ...source, sections: { overview: 4 } };
  assert.deepEqual(mergePublishedDetail(previous, detail, ['rentTerms']).sections, {
    overview: 4,
    documents: 3,
  });
  assert.deepEqual(mergePublishedDetail(previous, { ...detail, pdfHash: 'new' }, []).sections, {
    overview: 4,
  });
});
