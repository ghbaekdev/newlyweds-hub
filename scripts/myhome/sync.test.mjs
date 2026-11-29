import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { discoverLhPdf, processPdf, sync } from './sync.mjs';

test('PDF discovery follows the actual correction ID and ignores the static notice banner', () => {
  const html = `
    <span>정정 공고문이 있습니다.</span>
    <script>var currPanId = '0002'; var currPanKdCd = '02';</script>
    <a href="javascript:fileDownLoad('123');">입주자모집공고문.pdf</a>
    <a href="javascript:fileDownLoad('456');">팸플릿.pdf</a>`;
  const url = 'https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=0001';
  assert.deepEqual(discoverLhPdf(url, html), {
    correctionUrl: url.replace('0001', '0002') + '&panKdCd=02',
    cancelled: false,
    pdfUrl: 'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=123',
  });
  assert.equal(discoverLhPdf(url, html.replace("'02'", "'01'")).correctionUrl, null);
});

test('parses identical PDF bytes once and parses a replacement at the same URL', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'myhome-sync-test-'));
  let calls = 0;
  const parse = async () => {
    calls++;
    return { pageCount: 1 };
  };
  try {
    const first = await processPdf(directory, Buffer.from('%PDF-first'), parse);
    const repeated = await processPdf(directory, Buffer.from('%PDF-first'), parse);
    assert.deepEqual(repeated, first);
    assert.equal(calls, 1);
    const replacement = await processPdf(directory, Buffer.from('%PDF-replacement'), parse);
    assert.notEqual(replacement.hash, first.hash);
    assert.equal(calls, 2);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('publishing from a fresh runner preserves notices outside the API window', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'myhome-sync-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const previous = {
    fetchedAt: '2020-01-01T00:00:00.000Z',
    notices: [{ slug: 'rent-1', title: 'Past notice', pdfStatus: 'parsed' }],
  };
  const env = {
    DATA_GO_KR_SERVICE_KEY: 'test-key',
    NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SECRET_KEY: 'test-secret',
  };
  for (const [name, value] of Object.entries(env)) {
    const old = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (old === undefined) delete process.env[name];
      else process.env[name] = old;
    });
  }

  let published;
  let failRead = false;
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input);
    if (url.hostname === 'apis.data.go.kr') {
      const item = url.pathname.endsWith('/rsdtRcritNtcList')
        ? [{ pblancId: 2, pblancNm: 'New notice' }]
        : [];
      return Response.json({
        response: { header: { resultCode: '00' }, body: { totalCount: item.length, item } },
      });
    }
    assert.equal(url.pathname, '/rest/v1/myhome_catalog');
    if (options.method === 'GET') {
      if (failRead) return Response.json({ message: 'Access denied' }, { status: 403 });
      return Response.json([{ snapshot: previous }]);
    }
    assert.equal(options.method, 'POST');
    published = JSON.parse(options.body).snapshot;
    return new Response(null, { status: 201 });
  });

  await sync(directory, 0, true, []);
  assert.deepEqual(
    published?.notices.find(({ slug }) => slug === 'rent-1'),
    previous.notices[0],
  );
  assert.equal(published?.notices.find(({ slug }) => slug === 'rent-2')?.title, 'New notice');

  published = undefined;
  failRead = true;
  await assert.rejects(sync(directory, 0, true, []), /마이홈 게시 목록 조회 실패/);
  assert.equal(published, undefined);
});
