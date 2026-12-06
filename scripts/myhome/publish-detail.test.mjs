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

test('publication identity survives renamed and reordered annexes but changes on an official revision', async () => {
  const { publicationVersion } = await import('./publish-detail.mjs');
  const base = {
    pdfHash: 'a'.repeat(64),
    annexes: [
      { pdfHash: 'c'.repeat(64), pdfUrl: 'https://example.org/c.xlsx' },
      { pdfHash: 'b'.repeat(64), pdfUrl: 'https://example.org/b.pdf' },
    ],
  };
  assert.deepEqual(publicationVersion(base), {
    pdf: 'a'.repeat(64),
    revision: null,
    annexes: ['b'.repeat(64), 'c'.repeat(64)],
  });
  assert.deepEqual(
    publicationVersion({
      ...base,
      annexes: [...base.annexes]
        .reverse()
        .map((item) => ({ ...item, pdfUrl: 'https://example.org/new' })),
    }),
    publicationVersion(base),
  );
  assert.equal(
    publicationVersion({ ...base, documentRevision: 'correction-2' }).revision,
    'correction-2',
  );
});

test('publishes only explicitly scoped, won-denominated XLSX pairs without conflicting rows', async () => {
  const { automaticRentSection } = await import('./publish-detail.mjs');
  const sheet = { pdfUrl: 'https://example.org/notice.xlsx', pdfHash: 'd'.repeat(64) };
  const rent = {
    depositKrw: 13000000,
    monthlyRentKrw: 0,
    qualifier: '신혼부부 · 기본 임대조건',
    explicitWon: true,
    explicitScope: true,
  };
  const row = {
    sheet: '공급 목록',
    row: 12,
    group: 'A-1',
    address: '월암동',
    unit: '55A',
    rents: [rent],
  };
  const approved = automaticRentSection(sheet, { housingUnits: [row], hasFootnotes: false });
  assert.deepEqual(approved.rows[0].cells, [
    'A-1 · 월암동 · 55A',
    rent.qualifier,
    '13,000,000원',
    '0원',
  ]);
  assert.equal(approved.rows[0].source.label, '공급 목록 (행 12)');
  assert.equal(automaticRentSection(sheet, { housingUnits: [row], hasFootnotes: true }), undefined);
  assert.equal(
    automaticRentSection(sheet, {
      housingUnits: [row, { ...row, row: 13, rents: [{ ...rent, depositKrw: 14000000 }] }],
      hasFootnotes: false,
    }),
    undefined,
  );
  assert.equal(
    automaticRentSection(sheet, {
      housingUnits: [
        {
          ...row,
          rents: [
            { ...rent, explicitWon: false },
            { ...rent, explicitScope: false },
          ],
        },
      ],
      hasFootnotes: false,
    }),
    undefined,
  );
});

test('publishes comparable deadlines only for explicitly reviewed scopes', () => {
  const row = {
    stage: 'application',
    label: '인터넷 청약',
    channel: 'LH 청약플러스',
    startsAt: '2026-12-08T10:00:00+09:00',
    endsAt: '2026-12-10T16:00:00+09:00',
    page: 10,
  };
  const approved = {
    pdfUrl: 'https://apply.lh.or.kr/official.pdf',
    fields: { stages: [row, { ...row, channel: '현장' }] },
    reviews: {
      stages: { comparisonScopes: [{ appliesTo: 'recruitment', key: 'online' }, null] },
    },
  };
  const [online, inPerson] = toPublishedDetail(approved).sections.stages.rows;
  assert.deepEqual(
    online.comparisons.map(({ label, value }) => [label, value]),
    [
      ['접수 시작', '2026-12-08 10:00'],
      ['접수 마감', '2026-12-10 16:00'],
    ],
  );
  assert.equal(inPerson.comparisons, undefined);
});
