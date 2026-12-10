import assert from 'node:assert/strict';
import test from 'node:test';

import { buildInput, checkFields, run, validateResult } from './extract-matching.mjs';

const parsed = {
  pageCount: 3,
  pages: [
    { number: 1, text: '관계없는 내용' },
    { number: 2, text: '일반공급 55A   130,000  562,250' },
    { number: 3, text: '접수 12월 8일부터 10일까지' },
  ],
  matching: { schedule: [{ page: 3 }] },
};
const scope = {
  routes: ['general'],
  fields: { rent: [2], schedule: [3] },
};
const row = {
  routeIds: ['general'],
  unit: '55A',
  condition: '기본',
  depositKrw: 130000000,
  monthlyRentKrw: 562250,
  page: 2,
  evidence: '55A 130,000 562,250',
};

test('passes only missing fields and their relevant pages', () => {
  const input = buildInput(parsed, scope);
  assert.deepEqual(input.fields, { rent: [2] });
  assert.deepEqual(
    input.pages.map(({ number }) => number),
    [2],
  );
});

test('retains paired costs and rejects hallucinated or out-of-scope evidence', () => {
  const input = buildInput(parsed, scope);
  const result = { rent: [row], unresolved: [] };
  assert.doesNotThrow(() => validateResult(input, result));
  for (const update of [
    { page: 1 },
    { routeIds: ['accessible'] },
    { depositKrw: -1 },
    { depositKrw: null },
    { evidence: '55A 100,000' },
  ])
    assert.throws(() => validateResult(input, { ...result, rent: [{ ...row, ...update }] }));
});

test('requires a reason for omitted requested data and rejects extraneous fields', () => {
  const input = buildInput(parsed, scope);
  assert.throws(() => validateResult(input, { rent: [], unresolved: [] }));
  assert.doesNotThrow(() =>
    validateResult(input, {
      rent: [],
      unresolved: [
        { field: 'rent', reason: '병합 셀 확인 필요', page: 2, evidence: '일반공급 55A' },
      ],
    }),
  );
  assert.throws(() => validateResult(input, { rent: [row], schedule: [], unresolved: [] }));
});

test('only verified fields are eligible for approval and only Luna decisions permit retry', async () => {
  const { checkFields, validateReview } = await import('./extract-matching.mjs');
  const input = buildInput({ ...parsed, matching: {} }, scope);
  const bad = { ...row, page: 1 };
  const result = checkFields(input, {
    rent: [bad],
    schedule: [
      {
        routeIds: ['general'],
        label: '인터넷 청약',
        opensAt: '2026-12-08T10:00:00+09:00',
        closesAt: '2026-12-10T16:00:00+09:00',
        page: 3,
        evidence: '12월 8일부터 10일까지',
      },
    ],
    unresolved: [],
  });
  assert.equal(result.output.rent, undefined);
  assert.match(result.rejected.rent.reason, /범위/);
  assert.equal(result.output.schedule.length, 1);
  const job = {
    slug: 'test',
    pdfHash: 'one',
    pdfUrl: 'https://official.example/test.pdf',
    version: 1,
    input,
  };
  const candidate = { ...job, ...result, run: { fields: input.fields } };
  const review = {
    reviewer: '검토자',
    fields: {
      rent: { status: 'retry', reason: '금액 근거 페이지 오류', pages: [2] },
      schedule: { status: 'accepted', reason: '공식 원문 대조 완료' },
    },
  };
  assert.doesNotThrow(() => validateReview(job, candidate, review, 'luna'));
  assert.throws(() => validateReview(job, candidate, review, 'sol'), /Sol/);
  assert.throws(
    () =>
      validateReview(
        job,
        candidate,
        {
          ...review,
          fields: { ...review.fields, rent: { status: 'accepted', reason: '실패 항목 승인 시도' } },
        },
        'luna',
      ),
    /미확인/,
  );
});

test('keeps old candidates out of current approval after corrections and cancellation', async () => {
  const { assertCurrentVersion } = await import('./extract-matching.mjs');
  const job = { slug: 'test', pdfHash: 'one', pdfUrl: 'https://official.example/test.pdf' };
  assert.doesNotThrow(() => assertCurrentVersion(job, { ...job, pdfStatus: 'parsed' }));
  for (const change of [
    { pdfHash: 'two' },
    { pdfStatus: 'cancelled' },
    { duplicateOf: 'test-2' },
  ]) {
    assert.throws(
      () => assertCurrentVersion(job, { ...job, pdfStatus: 'parsed', ...change }),
      /보류/,
    );
  }
});

test('local approval checks candidate integrity and refuses an older PDF', async (t) => {
  const { mkdtemp, mkdir, readFile, rm, writeFile } = await import('node:fs/promises');
  const { createHash } = await import('node:crypto');
  const { spawnSync } = await import('node:child_process');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = await mkdtemp(join(tmpdir(), 'myhome-matching-test-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const write = (file, value) => writeFile(file, JSON.stringify(value));
  const pdf = Buffer.from('%PDF- test fixture');
  const pdfHash = createHash('sha256').update(pdf).digest('hex');
  const source = join(directory, 'pdfs', pdfHash);
  await mkdir(source, { recursive: true });
  await writeFile(join(source, 'original.pdf'), pdf);
  await write(join(source, 'extracted.json'), parsed);
  const notice = {
    slug: 'rent-test',
    pdfHash,
    pdfUrl: 'https://official.example/test.pdf',
    pdfStatus: 'parsed',
  };
  const catalog = join(directory, 'catalog.json');
  await write(catalog, { notices: [notice] });
  const scopePath = join(directory, 'scope.json');
  await write(scopePath, scope);
  const cli = (...args) =>
    spawnSync(process.execPath, ['scripts/myhome/extract-matching.mjs', ...args], {
      encoding: 'utf8',
      env: {
        ...process.env,
        MYHOME_CODEX: join(directory, 'missing-codex'),
        MYHOME_DATA_DIR: directory,
      },
    });
  const prepared = cli('prepare', notice.slug, scopePath);
  assert.equal(prepared.status, 0, prepared.stderr);
  const job = prepared.stdout.trim();
  const candidate = join(job, 'luna-candidate.json');
  const denied = cli('run', job, 'luna');
  assert.equal(denied.status, 1);
  assert.match(denied.stderr, /ChatGPT 로그인이 필요/);
  assert.equal(cli('run', job, 'luna').status, 1);
  await write(candidate, {
    ...notice,
    version: 1,
    run: { fields: { rent: [2] }, model: 'gpt-6-luna' },
    output: { rent: [row], unresolved: [] },
  });
  assert.equal(cli('approve', job).status, 1);
  const review = join(directory, 'review.json');
  await write(review, {
    reviewer: '문서 검토자',
    fields: { rent: { status: 'accepted', reason: '공식 원문과 일치' } },
  });
  assert.equal(cli('review', job, 'luna', review).status, 0);
  assert.equal(cli('approve', job).status, 0);
  assert.equal(
    JSON.parse(await readFile(join(job, 'approved.json'), 'utf8')).fields.rent[0].monthlyRentKrw,
    562250,
  );
  await write(catalog, { notices: [{ ...notice, pdfHash: 'b'.repeat(64) }] });
  assert.equal(cli('approve', job).status, 1);
  assert.equal(cli('approved', job).status, 1);
});

test('validates separated source fragments in page order when a table has intervening columns', () => {
  const input = buildInput(parsed, scope);
  assert.doesNotThrow(() =>
    validateResult(input, {
      rent: [{ ...row, evidence: '일반공급 … 130,000 … 562,250' }],
      unresolved: [],
    }),
  );
  assert.throws(
    () =>
      validateResult(input, {
        rent: [{ ...row, evidence: '562,250 … 130,000' }],
        unresolved: [],
      }),
    /근거/,
  );
});

test('full input batches retain source boundaries and cover every page with overlap', async () => {
  const { splitFullInput } = await import('./extract-matching.mjs');
  const pages = Array.from({ length: 12 }, (_, index) => ({ number: index + 1, text: '' }));
  const input = {
    full: true,
    pages,
    fields: { rent: pages.map(({ number }) => number) },
    sources: [
      { firstPage: 1, lastPage: 10 },
      { firstPage: 11, lastPage: 12, format: 'xlsx' },
    ],
  };
  assert.deepEqual(
    splitFullInput(input).map(({ fields }) => fields.rent),
    [[1, 2, 3, 4, 5, 6, 7, 8], [8, 9, 10], [11], [12]],
  );
});

test('spreadsheet evidence requires the returned deposit and monthly rent to be a pair on the cited row', () => {
  const input = {
    routes: ['general'],
    fields: { rent: [2] },
    pages: [
      {
        number: 2,
        format: 'xlsx',
        text: '행 8: 아파트 | A동 | 203호 | 55A | 130000000 | 562250 | 140000000 | 750000',
      },
    ],
  };
  const matched = { ...row, evidence: '아파트 … A동 … 203호 … 130000000 … 562250' };
  assert.doesNotThrow(() => validateResult(input, { rent: [matched], unresolved: [] }));
  assert.throws(
    () =>
      validateResult(input, {
        rent: [{ ...matched, monthlyRentKrw: 750000 }],
        unresolved: [],
      }),
    /금액 쌍/,
  );
  const partial = checkFields(
    input,
    {
      rent: [matched, { ...matched, monthlyRentKrw: 750000 }],
      unresolved: [],
    },
    { allowEmpty: true },
  );
  assert.deepEqual(partial.output.rent, [matched]);
  assert.match(partial.rejected.rent.reason, /금액 쌍/);
});

test('batch resumes completed document parts after a later Codex call fails', async (t) => {
  const { mkdir, mkdtemp, readFile, rm, writeFile } = await import('node:fs/promises');
  const { spawnSync } = await import('node:child_process');
  const { createHash } = await import('node:crypto');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const directory = await mkdtemp(join(tmpdir(), 'myhome-resume-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const original = Buffer.from('%PDF- resume fixture');
  const pdfHash = createHash('sha256').update(original).digest('hex');
  const source = join(directory, 'pdfs', pdfHash);
  await mkdir(source, { recursive: true });
  await writeFile(join(source, 'original.pdf'), original);
  await writeFile(
    join(source, 'extracted.json'),
    JSON.stringify({
      pageCount: 10,
      pages: Array.from({ length: 10 }, (_, index) => ({
        number: index + 1,
        text: '입주자 신청자료',
      })),
      matching: { rent: [{}], schedule: [{}] },
    }),
  );
  await writeFile(
    join(directory, 'catalog.json'),
    JSON.stringify({
      notices: [
        {
          slug: 'rent-resume',
          title: '신혼부부 행복주택 모집',
          kind: '임대',
          pdfHash,
          pdfStatus: 'parsed',
          pdfUrl: 'https://example.org/resume.pdf',
        },
      ],
    }),
  );
  const runner = join(directory, 'codex-fixture');
  await writeFile(
    runner,
    `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
if (args[0] === 'login') {
  console.log('Logged in using ChatGPT');
  process.exit(0);
}
const page = Number(fs.readFileSync(0, 'utf8').match(/\\[근거 번호 (\\d+)/)[1]);
const flag = ${JSON.stringify(join(directory, 'failed-once'))};
if (page === 8 && !fs.existsSync(flag)) {
  fs.writeFileSync(flag, '');
  process.exit(1);
}
fs.writeFileSync(args[args.indexOf('-o') + 1], JSON.stringify({
  eligibility: [{ routeIds: ['general'], condition: '입주자 신청자료', page, evidence: '입주자 신청자료' }],
  unresolved: [],
}));
`,
    { mode: 0o700 },
  );
  const batch = () =>
    spawnSync(process.execPath, ['scripts/myhome/extract-matching.mjs', 'batch'], {
      encoding: 'utf8',
      env: { ...process.env, MYHOME_DATA_DIR: directory, MYHOME_CODEX: runner },
    });
  const first = batch();
  assert.equal(first.status, 1, first.stderr);
  assert.match(JSON.parse(first.stdout).results[0].error, /2\/2/);
  const second = batch();
  assert.equal(second.status, 0, second.stderr);
  assert.match(second.stderr, /1\/2 이전 결과 사용/);
  const result = JSON.parse(second.stdout).results[0];
  const candidate = JSON.parse(await readFile(result.candidate, 'utf8'));
  assert.equal(candidate.run.batchCount, 2);
  assert.deepEqual(
    candidate.output.eligibility.map(({ page }) => page),
    [1],
  );
  assert.deepEqual(candidate.sourceLocations[8], {
    title: '신혼부부 행복주택 모집',
    url: 'https://example.org/resume.pdf',
    page: 8,
  });
  const jobDir = join(result.candidate, '..');
  const recheck = spawnSync(
    process.execPath,
    ['scripts/myhome/extract-matching.mjs', 'recheck', jobDir, 'luna'],
    {
      encoding: 'utf8',
      env: { ...process.env, MYHOME_DATA_DIR: directory, MYHOME_CODEX: join(directory, 'missing') },
    },
  );
  assert.equal(recheck.status, 0, recheck.stderr);
  assert.match(recheck.stderr, /2\/2 이전 결과 사용/);
  const rechecked = JSON.parse(await readFile(result.candidate, 'utf8'));
  assert.deepEqual(rechecked.output, candidate.output);
  const workerJob = join(directory, 'worker-job');
  await mkdir(workerJob);
  const workerInput = JSON.parse(await readFile(join(jobDir, 'job.json'), 'utf8'));
  workerInput.input.automatic = true;
  await writeFile(join(workerJob, 'job.json'), JSON.stringify(workerInput));
  const saved = new Map();
  let calls = 0;
  const worker = {
    readBatch: (key) => saved.get(key),
    writeBatch: (key, value) => saved.set(key, value),
    beforeBatch: () => {
      if (++calls === 2)
        throw Object.assign(new Error('batch budget reached'), { code: 'extraction_limit' });
    },
  };
  const previous = process.env.MYHOME_CODEX;
  process.env.MYHOME_CODEX = runner;
  t.after(() => {
    if (previous === undefined) delete process.env.MYHOME_CODEX;
    else process.env.MYHOME_CODEX = previous;
  });
  const partialFile = await run(directory, workerJob, 'luna', false, worker);
  const partial = JSON.parse(await readFile(partialFile, 'utf8'));
  assert.equal(partial.run.deferred.code, 'extraction_limit');
  assert.deepEqual(
    partial.output.eligibility.map(({ page }) => page),
    [1],
  );

  const resumedFile = await run(directory, workerJob, 'sol', false, worker);
  const resumed = JSON.parse(await readFile(resumedFile, 'utf8'));
  assert.equal(resumed.run.deferred, undefined);
  assert.equal(resumed.run.batchCount, 2);
  assert.equal(calls, 3, 'only the unfinished batch consumes a call on resume');
});

test('structured income and stages retain household dimensions and independently cited timeline fragments', () => {
  const input = {
    routes: ['general'],
    fields: { incomeLimits: [4], stages: [4] },
    pages: [
      { number: 4, text: '2인 맞벌이 90% 5,866,270원\n12.7(월) 대상자 서류 제출 안내\n10:00' },
    ],
  };
  const result = {
    incomeLimits: [
      {
        routeIds: ['general'],
        householdType: 'all',
        householdSize: 2,
        employment: 'dual_income',
        eligibleChildren: null,
        limitPercent: 90,
        limitKrw: 5866270,
        qualifier: null,
        page: 4,
        evidence: '2인 맞벌이 90% 5,866,270원',
      },
    ],
    stages: [
      {
        routeIds: ['general'],
        stage: 'document_submission',
        label: '서류 제출',
        startsAt: '2026-12-07T10:00:00+09:00',
        endsAt: null,
        channel: '온라인',
        relativeRule: null,
        dateEvidence: '12.7(월)',
        timeEvidence: '10:00',
        page: 4,
        evidence: '12.7(월) 10:00',
      },
    ],
    unresolved: [],
  };
  assert.doesNotThrow(() => validateResult(input, result));
  assert.throws(
    () =>
      validateResult(input, {
        ...result,
        stages: [{ ...result.stages[0], timeEvidence: '11:00' }],
      }),
    /시각/,
  );
  assert.throws(
    () =>
      validateResult(input, {
        ...result,
        stages: [{ ...result.stages[0], startsAt: '2026-12-09T10:00:00+09:00' }],
      }),
    /날짜 근거/,
  );
  assert.throws(
    () =>
      validateResult(input, {
        ...result,
        incomeLimits: [{ ...result.incomeLimits[0], limitKrw: 9999999 }],
      }),
    /금액/,
  );
});

test('structured schedules and qualifications share one context on a standard-sized PDF', async () => {
  const { splitFullInput } = await import('./extract-matching.mjs');
  const pages = Array.from({ length: 29 }, (_, index) => ({
    number: index + 1,
    text: '공고 본문',
  }));
  const input = {
    full: true,
    pages,
    fields: { stages: pages.map(({ number }) => number) },
    sources: [{ firstPage: 1, lastPage: 29 }],
  };
  const parts = splitFullInput(input);
  assert.equal(parts.length, 1);
  assert.equal(parts[0].pages.length, 29);
});

test('validates detailed supply and rent rows, including the payment balance', () => {
  const input = {
    fields: { supply: [2], rentTerms: [2] },
    pages: [
      {
        number: 2,
        text: '39형 신혼부부 20호 39.7926㎡\n39형 신혼부부 기본 100,800,000 10,080,000 90,720,000 436,800',
      },
    ],
    routes: ['general'],
  };
  const common = { unit: '39형', audience: '신혼부부', routeIds: ['general'], page: 2 };
  const rentTerms = {
    ...common,
    condition: '기본',
    depositKrw: 100800000,
    contractKrw: 10080000,
    balanceKrw: 90720000,
    monthlyRentKrw: 436800,
    evidence: '39형 신혼부부 기본 100,800,000 10,080,000 90,720,000 436,800',
  };
  const result = {
    supply: [
      {
        ...common,
        quantity: 20,
        area: '39.7926㎡',
        evidence: '39형 신혼부부 20호 39.7926㎡',
      },
    ],
    rentTerms: [rentTerms],
    unresolved: [],
  };
  assert.doesNotThrow(() => validateResult(input, result));
  assert.throws(
    () => validateResult(input, { ...result, rentTerms: [{ ...rentTerms, balanceKrw: 10080000 }] }),
    /계약금과 잔금/,
  );
});
