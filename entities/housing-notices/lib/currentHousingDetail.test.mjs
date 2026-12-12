import assert from 'node:assert/strict';
import test from 'node:test';

import { currentHousingDetail } from './currentHousingDetail.ts';
import { housingDocumentVersion } from './housingDocuments.ts';

const notice = {
  slug: 'gh-1',
  pdfStatus: 'parsed',
  pdfUrl: 'https://www.gh.or.kr/a.pdf',
  pdfHash: 'a'.repeat(64),
};
const detail = { document_version: housingDocumentVersion(notice) };

test('a detail is shown only with the documents it was written from', () => {
  assert.equal(currentHousingDetail(notice, detail), detail);
  assert.equal(currentHousingDetail(notice, undefined), undefined);
  assert.equal(
    currentHousingDetail({ ...notice, pdfHash: 'b'.repeat(64) }, detail),
    undefined,
    'the notice was corrected after the detail was written',
  );
  assert.equal(
    currentHousingDetail({ ...notice, pdfStatus: 'correction_pending' }, detail),
    undefined,
  );
  assert.equal(
    currentHousingDetail({ ...notice, pdfStatus: 'pending' }, { document_version: null }),
    undefined,
  );
});
