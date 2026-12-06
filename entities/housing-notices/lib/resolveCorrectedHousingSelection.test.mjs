import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveCorrectedHousingSelection } from './resolveCorrectedHousingSelection.ts';

test('requires one verified match for the previous document, route and selected option', () => {
  const from = { version: 'original', route: 'online', option: '55A' };
  const to = { version: 'corrected', route: 'online-new', option: '55A-new' };
  const source = { href: 'https://apply.lh.or.kr/official.pdf#page=3', label: '원문 3쪽' };
  const row = { routeCorrection: { from, to }, cells: ['인터넷 접수'], source };
  const detail = { pdfHash: 'corrected', sections: { stages: { rows: [row] } } };
  assert.deepEqual(resolveCorrectedHousingSelection(detail, from), {
    from,
    to,
    source,
    cells: row.cells,
  });
  assert.equal(resolveCorrectedHousingSelection(detail, { ...from, option: '55B' }), undefined);
  assert.equal(
    resolveCorrectedHousingSelection(
      { ...detail, sections: { stages: { rows: [row, row] } } },
      from,
    ),
    undefined,
  );
  assert.equal(resolveCorrectedHousingSelection({ ...detail, pdfHash: 'other' }, from), undefined);
});
