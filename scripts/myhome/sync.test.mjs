import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  consolidateLhCorrections,
  discoverLhPdf,
  ensureDocumentCache,
  processPdf,
  sync,
  syncDocument,
} from './sync.mjs';

test('reparses a cached PDF page index and caches genuinely empty text pages', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'myhome-page-index-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const source = Buffer.from('%PDF-fixture');
  const documentHash = createHash('sha256').update(source).digest('hex');
  const folder = path.join(directory, 'pdfs', documentHash);
  const cache = path.join(folder, 'extracted.json');
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, 'original.pdf'), source);
  const indexed = {
    schemaVersion: 7,
    documentHash,
    status: 'page_index',
    pages: [{ number: 1, text: '', status: 'parse_error' }],
  };
  await writeFile(cache, JSON.stringify(indexed));
  const parsed = {
    ...indexed,
    status: 'parsed',
    pages: [{ number: 1, text: '', status: 'ocr_needed' }],
  };
  const parser = path.join(directory, 'parser');
  await writeFile(parser, `#!/bin/sh\ncat <<'EOF'\n${JSON.stringify(parsed)}\nEOF\n`, {
    mode: 0o700,
  });
  const previous = process.env.MYHOME_PYTHON;
  process.env.MYHOME_PYTHON = parser;
  t.after(() => {
    if (previous === undefined) delete process.env.MYHOME_PYTHON;
    else process.env.MYHOME_PYTHON = previous;
  });
  const notice = { pdfHash: documentHash, officialUrl: 'https://www.myhome.go.kr/' };
  await ensureDocumentCache(notice, directory);
  assert.deepEqual(JSON.parse(await readFile(cache, 'utf8')), parsed);
  await rm(parser);
  await ensureDocumentCache(notice, directory);
});
test('SH and GH use the shared PDF and spreadsheet cache with their official attachment links', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'myhome-sync-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const pdf = Buffer.from('%PDF-test');
  const xlsx = Buffer.from('spreadsheet-test');
  const sections = [{ label: '입주 순위', sourcePage: 4 }];
  const store = async (bytes, result, type) => {
    const hash = createHash('sha256').update(bytes).digest('hex');
    const dir = path.join(directory, 'pdfs', hash);
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, 'extracted.json'),
      JSON.stringify({ ...result, documentHash: hash }),
    );
    await writeFile(path.join(dir, `original.${type}`), bytes);
    return hash;
  };
  const pdfHash = await store(pdf, { textPages: 1, sections }, 'pdf');
  const sheetHash = await store(xlsx, { schemaVersion: 6 }, 'xlsx');
  const sh = 'https://www.i-sh.co.kr/view.do?seq=313225';
  const shPdf =
    'https://www.i-sh.co.kr/main/com/file/innoFD.do?brdId=GS0401&seq=313225&fileTp=A&fileSeq=1';
  const gh = 'https://www.gh.or.kr/gh/announcement-of-salerental001.do?mode=view&articleNo=65397';
  const ghApply =
    'https://apply.gh.or.kr/sb/sr/sr7150/selectPbancDetailView.do?pbancKndCd=01&pbancNo=844';
  const ghPdf =
    'https://apply-cdn.gh.or.kr/sr/sr7150/selectFileDown.do?pbancNo=844&atchFileSn=1&atchFileDtlSn=4&mode=1';
  const ghXlsx = ghPdf.replace('DtlSn=4', 'DtlSn=5');
  t.mock.method(globalThis, 'fetch', async (input) => {
    switch (String(input)) {
      case sh:
        return new Response(`<script>initParam.downList = [
          {"brdId":"GS0401","seq":"313225","fileSeq":"1","fileTp":"A","oriFileNm":"신혼부부 입주자 모집 공고문.pdf"},
          {"brdId":"GS0401","seq":"313226","fileSeq":"2","fileTp":"A","oriFileNm":"정정 모집 공고문.pdf"}
        ];</script>`);
      case ghApply:
        return new Response(`<a href="${ghPdf}">모집공고문.pdf (1224499 Byte)</a>
          <a href="${ghPdf.replace('apply-cdn.gh.or.kr', 'untrusted.example')}">정정공고문.pdf</a>
          <a href="${ghXlsx}">공급대상주택목록.xlsx (4330 Byte)</a>`);
      case shPdf:
      case ghPdf:
        return new Response(pdf);
      case ghXlsx:
        return new Response(xlsx);
      default:
        assert.fail(`Unexpected address: ${input}`);
    }
  });

  const shResult = await syncDocument({ officialUrl: sh }, directory);
  assert.equal(shResult.pdfStatus, 'parsed');
  assert.equal(shResult.pdfHash, pdfHash);
  assert.deepEqual(shResult.extracted, sections);

  const ghResult = await syncDocument({ officialUrl: gh, detailUrl: ghApply }, directory);
  assert.equal(ghResult.pdfStatus, 'parsed');
  assert.equal(ghResult.pdfHash, pdfHash);
  assert.equal(ghResult.resolvedOfficialUrl, ghApply);
  assert.deepEqual(
    ghResult.pdfAnnexes.map(({ pdfHash }) => pdfHash),
    [sheetHash],
  );
});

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

test('publishing preserves old notices and merges successful sources when GH is unavailable', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'myhome-sync-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const previous = {
    fetchedAt: '2020-01-01T00:00:00.000Z',
    notices: [
      { slug: 'rent-1', title: 'Past notice', pdfStatus: 'parsed' },
      { slug: 'gh-1', title: 'Past GH notice', pdfStatus: 'manual' },
    ],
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
      if (url.pathname.includes('lhLeaseNoticeInfo1')) {
        const dsList =
          url.searchParams.get('UPP_AIS_TP_CD') === '06'
            ? [
                {
                  PAN_ID: '0000061000',
                  PAN_NM: '공공임대 입주자 모집공고',
                  PAN_DT: '20261125',
                  UPP_AIS_TP_CD: '06',
                  AIS_TP_CD: '08',
                  CCR_CNNT_SYS_DS_CD: '03',
                  ALL_CNT: '1',
                },
              ]
            : [];
        return Response.json([{}, { resHeader: [{ SS_CODE: 'Y' }], dsList }]);
      }
      const item = url.pathname.endsWith('/rsdtRcritNtcList')
        ? [
            {
              pblancId: 2,
              pblancNm: 'New notice',
              url: 'https://apply.lh.or.kr/test?panId=0000061000',
            },
          ]
        : [];
      return Response.json({
        response: { header: { resultCode: '00' }, body: { totalCount: item.length, item } },
      });
    }
    if (url.hostname === 'housing.seoul.go.kr') {
      const row = url.pathname.includes('publicLease')
        ? `<tr><td>1</td><td>행복주택</td><td>신혼부부 입주자 모집</td><td>2099-01-01</td><td>-</td><td>모집중</td><td>공급부</td><td><a href="https://www.i-sh.co.kr/view.do?seq=12345">공고</a></td></tr>`
        : '';
      return new Response(
        `<table><thead><tr><th>공고게시일</th></tr></thead><tbody>${row}</tbody></table>`,
      );
    }
    if (url.hostname === 'www.i-sh.co.kr')
      return new Response(
        `<table><tr><td class="cont"><p>접수기간 : 2099.01.02 ~ 2099.01.03</p></td></tr></table>`,
      );
    if (url.hostname.endsWith('.gh.or.kr')) return new Response(null, { status: 503 });
    if (options.method === 'GET') {
      assert.equal(url.pathname, '/rest/v1/myhome_catalog');
      if (failRead) return Response.json({ message: 'Access denied' }, { status: 403 });
      return Response.json([
        { snapshot: previous, write_revision: '11111111-1111-4111-8111-111111111111' },
      ]);
    }
    assert.equal(options.method, 'POST');
    assert.equal(url.pathname, '/rest/v1/rpc/replace_myhome_catalog');
    const body = JSON.parse(options.body);
    assert.equal(body.expected_revision, '11111111-1111-4111-8111-111111111111');
    published = body.next_snapshot;
    return Response.json('22222222-2222-4222-8222-222222222222');
  });

  await sync(directory, 0, true, []);
  assert.deepEqual(
    published?.notices.find(({ slug }) => slug === 'rent-1'),
    previous.notices[0],
  );
  assert.equal(
    published?.notices.find(({ slug }) => slug === 'rent-2')?.title,
    '공공임대 입주자 모집공고',
  );
  assert.equal(
    published?.notices.some(({ slug }) => slug === 'lh-0000061000'),
    false,
  );
  assert.equal(published?.notices.find(({ slug }) => slug === 'sh-12345')?.endsOn, '2099-01-03');
  assert.deepEqual(
    published?.notices.find(({ slug }) => slug === 'gh-1'),
    previous.notices[1],
  );

  published = undefined;
  failRead = true;
  await assert.rejects(sync(directory, 0, true, []), /마이홈 게시 목록 조회 실패/);
  assert.equal(published, undefined);
});

test('LH explicitly linked revisions collapse to the latest notice before PDF processing', async (t) => {
  const notice = (id, status, title = '수원당수 행복주택 모집공고') => ({
    slug: 'rent-' + id,
    title,
    kind: '임대',
    officialSource: 'lh',
    officialUrl: 'https://apply.lh.or.kr/detail?panId=' + id,
    noticeStatus: status,
  });
  const original = notice('1108', '정정공고중');
  const intermediate = notice('1119', '정정공고중');
  const latest = notice('1149', '공고중');
  const unrelated = notice('1150', '공고중');
  const complex = { ...original, slug: 'rent-complex', title: '별도 단지 모집' };
  const all = [original, intermediate, latest, unrelated, complex];
  t.mock.method(globalThis, 'fetch', async (input) => {
    const id = new URL(input).searchParams.get('panId');
    return new Response(
      `<script>var currPanId = '${id === '1108' ? '1119' : '1149'}'; var currPanKdCd = '02';</script>`,
    );
  });
  await consolidateLhCorrections(all, new Set(all.map((n) => n.slug)));
  assert.equal(original.duplicateOf, latest.slug);
  assert.equal(intermediate.duplicateOf, latest.slug);
  assert.equal(latest.duplicateOf, undefined);
  assert.equal(unrelated.duplicateOf, undefined);
  assert.equal(complex.duplicateOf, undefined);

  delete original.duplicateOf;
  delete intermediate.duplicateOf;
  await consolidateLhCorrections(all, new Set());
  assert.equal(original.duplicateOf, latest.slug);
});

test('LH lists housing annexes from the same official notice without confusing them with the body', () => {
  const url = 'https://apply.lh.or.kr/lhapply/apply/wt/wrtanc/selectWrtancInfo.do?panId=1';
  const html = `<a href="javascript:fileDownLoad('123');">입주자모집공고문.pdf</a>
    <a href="javascript:fileDownLoad('456');">붙임 공급주택목록.pdf</a>
    <a href="javascript:fileDownLoad('457');">공급대상주택목록.xlsx</a>
    <a href="javascript:fileDownLoad('789');">팸플릿.pdf</a>`;
  assert.deepEqual(discoverLhPdf(url, html).annexes, [
    {
      title: '붙임 공급주택목록.pdf',
      pdfUrl: 'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=456',
    },
    {
      title: '공급대상주택목록.xlsx',
      pdfUrl: 'https://apply.lh.or.kr/lhapply/lhFile.do?fileid=457',
      format: 'xlsx',
    },
  ]);
});

test('official LH correction is recorded when the corrected PDF cannot be fetched', async (t) => {
  const original = 'https://apply.lh.or.kr/detail?panId=1';
  const corrected = 'https://apply.lh.or.kr/detail?panId=2&panKdCd=02';
  t.mock.method(globalThis, 'fetch', async (input) => {
    const url = new URL(input);
    if (url.searchParams.has('fileid')) return new Response('', { status: 404 });
    return new Response(
      url.searchParams.get('panId') === '1'
        ? "<script>var currPanId = '2'; var currPanKdCd = '02';</script>"
        : '<a href="javascript:fileDownLoad(\'300\');">정정 모집공고문.pdf</a>',
    );
  });
  const result = await syncDocument({ officialUrl: original }, '/tmp');
  assert.equal(result.pdfStatus, 'correction_pending');
  assert.equal(result.resolvedOfficialUrl, corrected);
  assert.equal(result.pdfHash, null);
});

test('an already verified document survives a temporary fetch failure', async () => {
  const { recordDocumentFailure } = await import('./sync.mjs');
  const notice = { slug: 'rent-1', pdfStatus: 'parsed', pdfHash: 'previous', endsOn: '2026-12-08' };
  recordDocumentFailure(notice, '2026-12-06T01:00:00Z');
  assert.equal(notice.pdfStatus, 'parsed');
  assert.equal(notice.pdfHash, 'previous');
  assert.equal(notice.documentFailedAt, '2026-12-06T01:00:00Z');
});

test('the original LH page cannot undo a previously verified correction link', async (t) => {
  const original = 'https://apply.lh.or.kr/detail?panId=1';
  const corrected = 'https://apply.lh.or.kr/detail?panId=2&panKdCd=02';
  t.mock.method(globalThis, 'fetch', async (input) => {
    if (String(input) === original)
      return new Response('<a href="javascript:fileDownLoad(\'100\');">모집공고문.pdf</a>');
    assert.equal(String(input), corrected);
    return new Response('', { status: 503 });
  });
  const result = await syncDocument(
    {
      officialUrl: original,
      resolvedOfficialUrl: corrected,
      documentRevision: 'lh:2',
    },
    tmpdir(),
  );
  assert.equal(result.resolvedOfficialUrl, corrected);
  assert.equal(result.pdfStatus, 'correction_pending');
});

test('reads the official Myhome attachment identifier and ignores off-domain files', async () => {
  const { discoverBoardPdf } = await import('./provider-documents.mjs');
  const result = discoverBoardPdf(
    'https://m.myhome.go.kr/details?pblancId=10',
    `<table><tr><th>공고문</th><td>
      <a href="javascript:fnDownFile('file123', '1')">세부사항 안내문.pdf</a>
      <a href="https://example.com/모집공고문.pdf">외부 모집공고.pdf</a>
    </td></tr></table>`,
    'myhome',
  );
  assert.equal(
    result.pdfUrl,
    'https://m.myhome.go.kr/hws/com/fms/cvplFileDownload.do?atchFileId=file123&fileSn=1',
  );
});

test('keeps the filename when a GH attachment repeats the link as an image button', async () => {
  const { discoverBoardPdf } = await import('./provider-documents.mjs');
  const publicUrl = 'https://apply.gh.or.kr/sb/sr/sr7150/selectPbancDetailView.do?pbancNo=928';
  const file = 'https://apply-cdn.gh.or.kr/sr/sr7150/selectFileDown.do?pbancNo=928&atchFileDtlSn=2';
  const result = discoverBoardPdf(
    publicUrl,
    `<a href="${file}">대곡역두산위브_예비입주자_모집공고_확인.pdf (1017579 Byte)</a>
    <a href="${file}"><img alt="첨부파일 다운로드 버튼"></a>`,
    'gh',
  );
  assert.equal(result.pdfUrl, file);
});

test('downloads duplicate official GH PDF links and requires identical bytes before choosing one', async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), 'myhome-duplicate-body-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const body = Buffer.from('%PDF-official-body');
  const publicUrl = 'https://apply.gh.or.kr/sb/sr/sr7155/selectPbancDetailView.do?pbancNo=852';
  const file = (id) =>
    `https://apply-cdn.gh.or.kr/sr/sr7155/selectFileDown.do?pbancNo=852&atchFileDtlSn=${id}`;
  let secondBody = body;
  const { hash } = await processPdf(directory, body, async () => ({ textPages: 1 }));
  t.mock.method(globalThis, 'fetch', async (input) => {
    switch (String(input)) {
      case publicUrl:
        return new Response(`<a href="${file(2)}">입주자 추가 모집 공고문.pdf</a>
          <a href="${file(4)}">입주자 추가 모집 공고문.pdf</a>`);
      case file(2):
        return new Response(body);
      case file(4):
        return new Response(secondBody);
      default:
        assert.fail(`Unexpected address: ${input}`);
    }
  });
  const duplicate = await syncDocument({ officialUrl: publicUrl }, directory);
  assert.equal(duplicate.pdfHash, hash);

  secondBody = Buffer.from('%PDF-conflicting-body');
  const conflict = await syncDocument({ officialUrl: publicUrl }, directory);
  assert.equal(conflict.pdfStatus, 'unavailable');
  assert.equal(conflict.pdfHash, null);
});
