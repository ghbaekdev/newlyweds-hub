import assert from 'node:assert/strict';
import test from 'node:test';

import { checkMuseCandidate, createMuseJob } from './muse-candidate.mjs';
import { verifyDetailRows } from './verify-detail.mjs';

const pdf = 'a'.repeat(64);
const annex = 'b'.repeat(64);
const version = { pdf, revision: null, annexes: [annex] };
const notice = {
  slug: 'gh-apply-01-928',
  title: '장기전세 예비입주자 모집',
  kind: '임대',
  pdfHash: pdf,
  pdfUrl: 'https://apply.gh.or.kr/main.pdf',
  pdfAnnexes: [{ title: '상세', pdfHash: annex, pdfUrl: 'https://apply.gh.or.kr/detail.pdf' }],
};
const evidence = '보증금: 170,000,000원';
const overview = {
  documentHash: annex,
  page: 1,
  label: '보증금',
  value: '170,000,000원',
  evidence,
  routeIds: [],
};
const job = {
  slug: notice.slug,
  input: {
    fields: { overview: [1, 2], rentTerms: [1, 2] },
    routes: [],
    pages: [
      { number: 1, text: '공고' },
      { number: 2, text: evidence },
    ],
    sources: [
      { pdfHash: pdf, firstPage: 1, lastPage: 1 },
      { pdfHash: annex, firstPage: 2, lastPage: 2 },
    ],
  },
};
const candidate = { slug: notice.slug, version, fields: { overview: [overview] }, unresolved: [] };

test('exports a versioned Muse job for rental or sale with official document locations', () => {
  const output = createMuseJob(notice, version);
  assert.deepEqual(output.version, version);
  assert.deepEqual(
    output.documents.map(({ documentHash }) => documentHash),
    [pdf, annex],
  );
  assert.ok(output.resultSchema.properties.fields.properties.rentTerms);
  assert.equal(output.resultSchema.properties.fields.properties.saleTerms, undefined);
  assert.ok(
    createMuseJob({ ...notice, kind: '분양' }, version).resultSchema.properties.fields.properties
      .saleTerms,
  );
});

test('maps each original PDF page and retains verified rows when another source is invalid', () => {
  const invalid = { ...overview, documentHash: 'c'.repeat(64) };
  const badValue = { ...overview, value: '10,000원' };
  const result = checkMuseCandidate(job, notice, version, {
    ...candidate,
    fields: { overview: [overview, invalid, badValue] },
  });
  assert.equal(result.output.overview[0].page, 2);
  assert.ok(result.rejected.overview);
  assert.ok(result.rejected.rentTerms);
  assert.equal(result.run.rejectedRows.overview, 1);
  assert.equal(
    verifyDetailRows('overview', result.output.overview, job.input.pages).accepted.length,
    1,
  );
});

test('rejects stale candidates and holds rows that assign their own application routes', () => {
  assert.throws(
    () =>
      checkMuseCandidate(job, notice, version, {
        ...candidate,
        version: { ...version, revision: '정정' },
      }),
    /버전/u,
  );
  const result = checkMuseCandidate(job, notice, version, {
    ...candidate,
    fields: { overview: [{ ...overview, routeIds: ['general'] }] },
  });
  assert.deepEqual(result.output.overview, []);
  assert.ok(result.rejected.overview);
});
