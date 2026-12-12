import { createClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
import test from 'node:test';

import { readClaimedNotice, selectDetailNotices } from './process-details.mjs';

test('prioritizes corrections and new notices while reserving a slot for closed sales', () => {
  const today = '2026-12-06';
  const notices = [
    { slug: 'sale-1', endsOn: '2026-11-01', kind: '분양' },
    { slug: 'rent-1', checkedAt: '2026-12-01', title: '일반 임대' },
    { slug: 'sh-1', pdfStatus: 'correction_pending' },
    { slug: 'gh-1', kind: '분양', title: '일반 분양' },
    { slug: 'rent-2', duplicateOf: 'sh-1' },
    { slug: 'sale-2', pdfStatus: 'cancelled' },
    { slug: 'rent-3', officialUrl: 'https://www.myhome.go.kr/', pdfStatus: 'pending' },
  ];
  const records = new Map([
    [
      'rent-3',
      {
        sourceKey: 'https://www.myhome.go.kr/',
        version: null,
        nextAttempt: '2026-12-09',
      },
    ],
  ]);
  assert.deepEqual(
    selectDetailNotices(notices, records, today, Date.parse(today)).map(({ slug }) => slug),
    ['sh-1', 'gh-1', 'sale-1', 'rent-1'],
  );
});

test('a document revision reopens work in a retry window', () => {
  const today = '2026-12-06';
  const notice = {
    slug: 'gh-1',
    pdfStatus: 'parsed',
    pdfHash: 'b'.repeat(64),
    documentRevision: '2',
  };
  const records = new Map([
    [
      'gh-1',
      {
        nextAttempt: '2027-01-01',
        version: { pdf: 'a'.repeat(64), revision: '1', annexes: [] },
      },
    ],
  ]);
  assert.deepEqual(selectDetailNotices([notice], records, today, Date.parse(today)), [notice]);
});

test('reopens GH long-term lease table fields under the new parser rules', () => {
  const notice = {
    slug: 'gh-apply-01-928',
    kind: '임대',
    officialSource: 'gh',
    supplyType: '장기전세',
    pdfStatus: 'parsed',
    pdfHash: 'a'.repeat(64),
  };
  const record = {
    tableRules: 1,
    version: { pdf: notice.pdfHash, revision: null, annexes: [] },
    status: 'review',
    nextAttempt: '2027-01-01',
    fields: { supply: { status: 'review' } },
  };
  const today = '2026-12-12';
  const now = Date.parse(today);
  const records = new Map([[notice.slug, record]]);
  assert.deepEqual(selectDetailNotices([notice], records, today, now), [notice]);
  assert.deepEqual(
    selectDetailNotices([{ ...notice, officialSource: 'lh' }], records, today, now),
    [],
  );
});

test('a claimed notice uses the fresh catalog and respects the previous worker retry window', async () => {
  const notice = { slug: 'gh-1', pdfStatus: 'parsed', pdfHash: 'a'.repeat(64) };
  const client = createClient('https://local.invalid', 'fixture-key', {
    auth: { persistSession: false },
    global: { fetch: async () => Response.json({ snapshot: { notices: [notice] } }) },
  });
  const now = Date.parse('2026-12-06');
  const record = {
    version: { pdf: 'a'.repeat(64), revision: null, annexes: [] },
    nextAttempt: '2026-12-07',
  };
  assert.equal(await readClaimedNotice(client, notice.slug, record, now), undefined);
  assert.deepEqual(await readClaimedNotice(client, notice.slug, record, now, true), notice);
});

test('a new table rule reopens only unresolved supported fields in a scheduled review', () => {
  const notice = {
    slug: 'rent-1',
    kind: '매입임대',
    pdfStatus: 'parsed',
    pdfHash: 'a'.repeat(64),
    pdfAnnexes: [{ format: 'xlsx', pdfHash: 'b'.repeat(64) }],
  };
  const version = { pdf: notice.pdfHash, revision: null, annexes: ['b'.repeat(64)] };
  const record = {
    version,
    status: 'review',
    nextAttempt: '2027-01-01',
    fields: { spreadsheetRent: { status: 'review' }, overview: { status: 'published' } },
  };
  const now = Date.parse('2026-12-07');
  assert.deepEqual(
    selectDetailNotices([notice], new Map([[notice.slug, record]]), '2026-12-07', now),
    [notice],
  );
  const unrelated = { ...notice, kind: '공공분양', pdfAnnexes: [] };
  assert.deepEqual(
    selectDetailNotices(
      [unrelated],
      new Map([
        [
          notice.slug,
          {
            ...record,
            version: { ...version, annexes: [] },
          },
        ],
      ]),
      '2026-12-07',
      now,
    ),
    [],
  );
});
