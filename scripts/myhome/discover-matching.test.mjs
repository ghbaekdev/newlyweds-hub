import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { discoverMatching, inferMatchingScope } from './discover-matching.mjs';

const parsed = {
  pageCount: 6,
  pages: [
    { number: 1, text: '신혼부부 공고 안내' },
    {
      number: 2,
      text: '■ 임대조건\n임대보증금(천원)  월임대료(원)\n55A     130,000    562,250\n55AS (주거약자용) 130,000 562,250',
    },
    {
      number: 3,
      text: '■ 신청 자격\n신혼부부·예비신혼부부 자격은 무주택세대구성원\n가구원수별 월평균소득 및 총자산·자동차가액 기준',
    },
    { number: 4, text: '■ 공급 일정\n인터넷 청약신청\n12.08.(화) 10:00 ~ 12.10.(목) 16:00' },
    { number: 5, text: '■ 서류 제출\n부적격 증빙 12.15.(화) 10:00부터\n총자산 확인 방법' },
    { number: 6, text: '■ 기타 유의사항\n임대보증금과 월임대료가 갱신 시 변경될 수 있음' },
  ],
};

test('uses the same batch for SH tailored newlywed housing, GH happy housing, and LH newlywed rentals', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'myhome-discovery-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const pdfHash = 'a'.repeat(64);
  const source = join(directory, 'pdfs', pdfHash);
  await mkdir(source, { recursive: true });
  await writeFile(join(source, 'extracted.json'), JSON.stringify(parsed));
  const examples = [
    ['sh-1', '신혼부부 수요자맞춤형 주택 모집', 'https://www.i-sh.co.kr/public.pdf'],
    ['gh-1', '안양냉천 경기행복주택 입주자 모집공고', 'https://apply-cdn.gh.or.kr/public.pdf'],
    ['lh-1', '신혼·신생아 매입임대주택 모집', 'https://apply.lh.or.kr/public.pdf'],
    ['lh-2', '대학생 청년 매입임대주택 모집', 'https://apply.lh.or.kr/other.pdf'],
  ];
  const notices = examples.map(([slug, title, pdfUrl]) => ({
    slug,
    title,
    pdfUrl,
    pdfHash,
    kind: '임대',
    pdfStatus: 'parsed',
  }));
  await writeFile(join(directory, 'catalog.json'), JSON.stringify({ notices }));
  const result = await discoverMatching(directory, {
    limit: 10,
    today: '2026-12-03',
    structured: true,
    full: true,
    version: 1,
    prepare: async (_directory, slug) => slug,
  });
  assert.deepEqual(
    result.jobs.map(({ slug }) => slug),
    ['gh-1', 'lh-1', 'sh-1'],
  );
});

test('finds price rows, qualification and actual application pages while excluding notices about later stages', () => {
  const result = inferMatchingScope(parsed);
  assert.deepEqual(result.scope.fields, { eligibility: [3], rent: [2], schedule: [4] });
  assert.deepEqual(result.scope.imagePages, [2]);
  assert.ok(result.scope.routes.includes('accessible-general'));
  assert.deepEqual(result.held, {});
});

test('holds annex costs or low confidence content without sending the entire PDF', () => {
  const result = inferMatchingScope(
    {
      ...parsed,
      pages: [
        { number: 1, text: '임대보증금과 월임대료 세부 내역은 첨부 주택내역 참조' },
        { number: 2, text: '신혼부부 안내' },
        { number: 3, text: '' },
      ],
    },
    ['schedule'],
  );
  assert.ok(!Object.keys(result.scope.fields).length);
  assert.deepEqual(result.held, { rent: 'annex_required', eligibility: 'page_not_located' });
});

test('uses the latest PDF version, reuses an open job and never dispatches reviewed or existing candidates', async (t) => {
  const { mkdir, mkdtemp, rm, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = await mkdtemp(join(tmpdir(), 'myhome-discovery-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const write = async (file, data) => {
    await mkdir(join(file, '..'), { recursive: true });
    await writeFile(file, JSON.stringify(data));
  };
  const notice = {
    slug: 'rent-test',
    title: '신혼부부 행복주택 모집',
    kind: '임대',
    pdfUrl: 'https://example.org/official.pdf',
    pdfHash: 'a'.repeat(64),
    pdfStatus: 'parsed',
    endsOn: '2026-12-08',
  };
  const corrected = { ...notice, pdfHash: 'b'.repeat(64) };
  const catalog = join(directory, 'catalog.json');
  await write(catalog, {
    notices: [
      { ...notice, duplicateOf: 'rent-test', slug: 'rent-duplicate' },
      { ...notice, slug: 'rent-old', endsOn: '2026-10-08' },
      notice,
    ],
  });
  for (const hash of [notice.pdfHash, corrected.pdfHash])
    await write(join(directory, 'pdfs', hash, 'extracted.json'), parsed);
  const options = {
    limit: 1,
    today: '2026-11-30',
    version: 1,
    async prepare(root, slug, scope, hash) {
      const jobDir = join(root, 'matching', slug, hash, 'v1-test');
      await write(join(jobDir, 'job.json'), {
        slug,
        pdfHash: hash,
        pdfUrl: notice.pdfUrl,
        input: scope,
      });
      return jobDir;
    },
  };
  const first = await discoverMatching(directory, options);
  assert.equal(first.considered, 1);
  assert.equal(first.jobs.length, 1);
  assert.deepEqual((await discoverMatching(directory, options)).jobs, first.jobs);
  const jobDir = first.jobs[0].jobDir;
  await write(join(jobDir, 'luna-candidate.json'), { failedEvidence: true });
  assert.deepEqual((await discoverMatching(directory, options)).jobs, []);
  await write(join(jobDir, 'approved.json'), {
    pdfUrl: notice.pdfUrl,
    pdfHash: notice.pdfHash,
    fields: { rent: [{ page: 2 }] },
  });
  assert.deepEqual((await discoverMatching(directory, options)).held[0].fields, [
    'eligibility',
    'schedule',
  ]);
  await write(catalog, { notices: [corrected] });
  assert.equal((await discoverMatching(directory, options)).jobs[0].pdfHash, corrected.pdfHash);
});

test('full document fallback includes every page for unknown evidence and leaves missing annexes on hold', async (t) => {
  const { mkdir, mkdtemp, rm, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = await mkdtemp(join(tmpdir(), 'myhome-full-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const pdfHash = 'a'.repeat(64);
  const source = join(directory, 'pdfs', pdfHash);
  await mkdir(source, { recursive: true });
  await writeFile(
    join(directory, 'catalog.json'),
    JSON.stringify({
      notices: [
        {
          slug: 'rent-full',
          title: '신혼부부 행복주택 모집',
          kind: '임대',
          pdfHash,
          pdfUrl: 'https://example.org/official.pdf',
          pdfStatus: 'parsed',
        },
      ],
    }),
  );
  await writeFile(
    join(source, 'extracted.json'),
    JSON.stringify({
      pageCount: 2,
      pages: [
        { number: 1, text: '세부 임대료는 첨부 주택내역 참조' },
        { number: 2, text: '' },
      ],
    }),
  );
  const options = {
    limit: 3,
    today: '2026-11-30',
    version: 1,
    full: true,
    prepare: async (_root, _slug, scope) => {
      assert.equal(scope.full, true);
      return 'job';
    },
  };
  const result = await discoverMatching(directory, options);
  assert.deepEqual(result.jobs[0]?.fields, { eligibility: [1, 2], schedule: [1, 2] });
  assert.deepEqual(result.held[0].fields, { rent: 'annex_required' });

  const catalogPath = join(directory, 'catalog.json');
  const { readFile } = await import('node:fs/promises');
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
  const annexHash = 'b'.repeat(64);
  const annexSource = join(directory, 'pdfs', annexHash);
  await mkdir(annexSource);
  await writeFile(
    join(annexSource, 'extracted.json'),
    JSON.stringify({
      pageCount: 1,
      pages: [{ number: 1, text: '임대보증금 월임대료', locator: '목록 (행 1–2)' }],
    }),
  );
  catalog.notices[0].pdfAnnexes = [
    {
      pdfHash: annexHash,
      pdfUrl: 'https://example.org/housing.xlsx',
      format: 'xlsx',
      title: '주택목록',
    },
  ];
  await writeFile(catalogPath, JSON.stringify(catalog));
  const withAnnex = await discoverMatching(directory, options);
  assert.deepEqual(withAnnex.jobs[0].fields, {
    eligibility: [1, 2],
    schedule: [1, 2],
    rent: [1, 2, 3],
  });
  assert.deepEqual(withAnnex.held, []);
  const combined = await discoverMatching(directory, {
    ...options,
    structured: true,
    includeLegacy: true,
    limit: 1,
  });
  assert.equal(combined.jobs.length, 1);
  assert.deepEqual(combined.jobs[0].fields.rent, [1, 2, 3]);
  assert.deepEqual(combined.jobs[0].fields.incomeLimits, [1, 2]);
  assert.deepEqual(combined.jobs[0].fields.stages, [1, 2]);
});
