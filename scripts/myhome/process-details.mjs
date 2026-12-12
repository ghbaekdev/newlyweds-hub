import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

import { fullDocument } from './discover-matching.mjs';
import { prepare, run, sourceLocations } from './extract-matching.mjs';
import { checkMuseCandidate, createMuseJob } from './muse-candidate.mjs';
import { createPublicationClient, publishDetail, recordDetailWork } from './publication-store.mjs';
import {
  publicationVersion,
  rowIdentity,
  toPublishedDetail,
  verifiedSpreadsheetSection,
} from './publish-detail.mjs';
import { structuredInputVersion, structuredMatchingFields } from './structured-matching.mjs';
import { ensureDocumentCache, syncDocument } from './sync.mjs';
import { verifyDetailRows, verifyIncomeTables } from './verify-detail.mjs';

const tableRules = 2;
const spreadsheetScope = (notice) =>
  !notice.kind?.endsWith('분양') &&
  !notice.pdfAnnexPending &&
  (notice.pdfAnnexes ?? []).filter(({ format }) => format === 'xlsx').length === 1;
const incomeScope = (notice) => /신혼.*신생아.*매입임대/u.test(notice.title ?? '');
const longLeaseScope = (notice) =>
  notice.officialSource === 'gh' &&
  /장기전세/u.test(`${notice.supplyType ?? ''} ${notice.title ?? ''}`);
const day = 86400000;
const hashPattern = /^[0-9a-f]{64}$/u;
const sourceKey = (notice) =>
  [notice.officialUrl, notice.resolvedOfficialUrl, notice.detailUrl, notice.documentRevision]
    .filter((value) => value != null)
    .join('|');
const versionFor = (notice) =>
  ['parsed', 'no_text'].includes(notice.pdfStatus) &&
  !notice.pdfOriginalPending &&
  hashPattern.test(notice.pdfHash)
    ? publicationVersion({ ...notice, annexes: notice.pdfAnnexes })
    : null;
const json = (file) => readFile(file, 'utf8').then(JSON.parse);
const sameVersion = (a, b) =>
  a?.pdf === b?.pdf &&
  a?.revision === b?.revision &&
  Boolean(a?.annexPending) === Boolean(b?.annexPending) &&
  JSON.stringify(a?.annexes) === JSON.stringify(b?.annexes);

function matchingRecord(notice, record) {
  if (!record || !sameVersion(record.version, versionFor(notice))) return {};
  if (!record.version && record.sourceKey !== sourceKey(notice)) return {};
  if (
    !record.version ||
    record.tableRules === tableRules ||
    !['review', 'retry'].includes(record.status)
  )
    return record;
  const fields = { ...record.fields };
  const previousRules = record.tableRules ?? 0;
  const reopens = [
    ['spreadsheetRent', previousRules < 1 && spreadsheetScope(notice)],
    ['incomeLimits', previousRules < 1 && incomeScope(notice)],
    ...['supply', 'rentTerms', 'stages'].map((field) => [
      field,
      previousRules < 2 && longLeaseScope(notice),
    ]),
  ].filter(
    ([field, applies]) =>
      applies && !['published', 'not_applicable'].includes(fields[field]?.status),
  );
  if (!reopens.length) return record;
  for (const [field] of reopens) {
    if (fields[field]) fields[field] = { ...fields[field], status: 'waiting' };
  }
  return { ...record, fields, attempts: 0, nextAttempt: null };
}

function priority(notice, today) {
  if (notice.pdfStatus === 'correction_pending') return 0;
  if (notice.endsOn && notice.endsOn < today) return 3;
  if (!notice.checkedAt || notice.documentRevision) return 1;
  return 2;
}

export function selectDetailNotices(notices, records, today, now) {
  const ordered = notices
    .filter(
      ({ slug, duplicateOf, pdfStatus }) =>
        /^[\da-z-]+$/u.test(slug) && !duplicateOf && pdfStatus !== 'cancelled',
    )
    .map((notice) => ({
      notice,
      record: matchingRecord(notice, records.get(notice.slug)),
    }))
    .filter(({ record }) => !record.nextAttempt || Date.parse(record.nextAttempt) <= now)
    .sort(
      (a, b) =>
        priority(a.notice, today) - priority(b.notice, today) ||
        (a.record.lastAttempt ?? '').localeCompare(b.record.lastAttempt ?? '') ||
        (b.notice.announceDate ?? '').localeCompare(a.notice.announceDate ?? '') ||
        a.notice.slug.localeCompare(b.notice.slug),
    );
  const active = ordered.filter(({ notice }) => priority(notice, today) < 3);
  const closed = ordered.filter(({ notice }) => priority(notice, today) === 3);
  const candidates = [];
  while (active.length || closed.length) {
    candidates.push(...active.splice(0, 2), ...closed.splice(0, 1));
  }
  return candidates.map(({ notice }) => notice);
}

class Deferred extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

async function rpc(client, name, args) {
  const { data, error } = await client.rpc(name, args);
  if (error) throw new Error(`${name}: ${error.message}`);
  return data;
}

async function saveQueue(client, slug, token, record, release = false) {
  const { data, error } = await client
    .from('myhome_detail_queue')
    .update({
      record,
      updated_at: new Date().toISOString(),
      ...(release && { lease: null, lease_until: null }),
    })
    .eq('slug', slug)
    .eq('lease', token)
    .gt('lease_until', new Date().toISOString())
    .select('slug')
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Deferred('공고 작업 실행권이 만료됐어요.');
}

async function readQueue(client) {
  const records = new Map();
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await client
      .from('myhome_detail_queue')
      .select('slug, record')
      .order('slug')
      .range(offset, offset + 499);
    if (error) throw new Error(error.message);
    for (const { slug, record } of data) records.set(slug, record);
    if (data.length < 500) return records;
  }
}

async function replaceNotice(client, lease, before, after) {
  const notice = { ...after };
  delete notice.extracted;
  if (
    !(await rpc(client, 'update_myhome_detail_notice', {
      target: before.slug,
      token: lease,
      expected_notice: before,
      next_notice: notice,
    }))
  )
    throw new Deferred('처리 중 카탈로그가 갱신됐어요.');
  return notice;
}

async function refreshNotice(client, lease, initial, root) {
  let current = initial;
  const checkedAt = new Date().toISOString();
  const base = { ...initial };
  const result = await syncDocument(base, root, async (pending) => {
    current = await replaceNotice(client, lease, current, { ...base, ...pending });
  });
  const next = { ...base, ...result, checkedAt, documentFailedAt: undefined };
  // A temporary missing link does not invalidate a version already confirmed on the board.
  if (
    versionFor(current) &&
    ['unavailable', 'manual'].includes(result.pdfStatus) &&
    current.documentRevision === result.documentRevision
  ) {
    throw new Error('공식 파일 링크를 다시 확인할 수 없어요.');
  }
  return replaceNotice(client, lease, current, next);
}

class StageFailure extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function readCurrentDetail(client, notice) {
  const expected = versionFor(notice);
  if (!expected) return null;
  return rpc(client, 'read_myhome_detail', {
    notice_slug: notice.slug,
    expected_version: expected,
  });
}

function samePublishedRow(actual, expected) {
  return (
    actual &&
    isDeepStrictEqual(actual.cells, expected.cells) &&
    (expected.source.table
      ? actual.source.documentHash === expected.source.documentHash &&
        actual.source.label === expected.source.label &&
        new URL(actual.source.href).hash === new URL(expected.source.href).hash &&
        isDeepStrictEqual(actual.source.table, expected.source.table) &&
        isDeepStrictEqual(actual.footnotes, expected.footnotes)
      : actual.source.documentHash === expected.source.documentHash &&
        new URL(actual.source.href).hash === new URL(expected.source.href).hash)
  );
}

async function publishWorkerDetail(client, notice, lease, detail, reviews, state) {
  const previousCounts = state.stages.publication?.counts;
  state.stages.publication = { status: 'pending', counts: previousCounts };
  const status = await publishDetail(client, notice.slug, detail, {
    lease,
    documentRevision: notice.documentRevision,
    pdfAnnexPending: notice.pdfAnnexPending,
    review: { method: 'verified-worker', reviews },
  });
  if (status === 'stale')
    throw new Deferred('게시 전에 공식 문서 버전이 변경됐어요.', 'source_version_changed');
  if (status === 'held') {
    state.stages.publication = { status: 'held', code: 'source_pending' };
    return {};
  }
  let current;
  try {
    current = await readCurrentDetail(client, notice);
  } catch (error) {
    throw new StageFailure('publication_readback', error.message);
  }
  if (!current)
    throw new StageFailure(
      'publication_readback',
      '현재 공고 버전에서 게시 결과를 확인하지 못했어요.',
    );
  const counts = {};
  for (const [field, section] of Object.entries(detail.sections)) {
    const actual = current.sections[field];
    if (!isDeepStrictEqual(actual?.headers, section.headers)) continue;
    counts[field] = section.rows.filter((row) =>
      actual.rows.some((saved) =>
        samePublishedRow(saved, {
          ...row,
          source: {
            ...row.source,
            documentHash:
              row.source.documentHash ??
              [detail, ...detail.annexes].find(
                ({ pdfUrl }) => pdfUrl.split('#')[0] === row.source.href.split('#')[0],
              )?.pdfHash,
          },
        }),
      ),
    ).length;
  }
  state.stages.publication = {
    status: Object.entries(detail.sections).every(
      ([field, section]) => counts[field] === section.rows.length,
    )
      ? 'confirmed'
      : 'partial',
    counts: { ...previousCounts, ...counts },
  };
  return counts;
}

const documentFolder = (root, hash) => path.join(root, 'pdfs', hash);

async function publishParsedSections({ client, notice, lease, fields, main, state }) {
  const field = notice.kind.endsWith('분양') ? 'saleTerms' : 'rentTerms';
  const amounts =
    notice.pdfAnnexPending || fields[field]?.status === 'published'
      ? []
      : main.pages
          .flatMap((page) => page[field] ?? [])
          .filter((row) => !row.sourceLabel || longLeaseScope(notice));
  const matches = new Map();
  for (const row of amounts) {
    const key = JSON.stringify([row.unit, row.audience, row.condition]);
    matches.set(key, matches.has(key) ? null : row);
  }
  const prices = [...matches.values()].filter(Boolean);
  const totals = main.pages.flatMap(({ number, text }) =>
    [
      ...text.matchAll(
        /^\s*(?:[■□]\s*)?공급(?:대상\s*)?주택\s*:\s*총\s*([\d,]+)\s*(호|세대)\s*$/gmu,
      ),
    ].map(([, count, unit]) => ({ label: '총 공급 호수', value: `${count}${unit}`, page: number })),
  );
  const income =
    main.documentHash === notice.pdfHash &&
    !notice.pdfAnnexPending &&
    fields.incomeLimits?.status !== 'published'
      ? verifyIncomeTables(main.pages)
      : null;
  const longLease =
    longLeaseScope(notice) && main.documentHash === notice.pdfHash && !notice.pdfAnnexPending
      ? Object.fromEntries(
          ['supply', 'stages'].flatMap((name) => {
            if (fields[name]?.status === 'published') return [];
            const unique = new Map();
            for (const row of main.pages.flatMap((page) => page[name] ?? [])) {
              const identity = JSON.stringify(rowIdentity(name, row));
              unique.set(identity, unique.has(identity) ? null : row);
            }
            const rows = [...unique.values()].filter(Boolean);
            return rows.length ? [[name, rows]] : [];
          }),
        )
      : {};
  if (income && (income.accepted.length || income.withheld)) {
    state.stages.validation.incomeLimits = {
      accepted: income.accepted.length,
      withheld: income.withheld,
      held: income.held,
      ...(income.withheld && { code: 'evidence_mismatch' }),
    };
  }
  const found = {
    ...longLease,
    ...(prices.length && { [field]: prices }),
    ...(income?.accepted.length && { incomeLimits: income.accepted }),
    ...(!fields.overview && totals.length === 1 && { overview: totals }),
  };
  if (!Object.keys(found).length) return;
  const reviews = Object.fromEntries(
    Object.keys(found).map((field) => [
      field,
      {
        partial: true,
        source: 'pdf-parser',
        ...(field === 'overview' && { independentOfMissingAnnex: true }),
      },
    ]),
  );
  const annexes = notice.pdfAnnexes ?? [];
  const confirmed = await publishWorkerDetail(
    client,
    notice,
    lease,
    toPublishedDetail({
      ...notice,
      sources: [{ pdfUrl: notice.pdfUrl }, ...annexes],
      fields: found,
      reviews,
    }),
    reviews,
    state,
  );
  if (prices.length) {
    fields[field] =
      confirmed[field] === prices.length &&
      prices.length === amounts.length &&
      (field === 'rentTerms' || prices.every(({ paymentSchedule }) => paymentSchedule))
        ? { status: 'published', rows: prices.length }
        : {
            status: 'waiting',
            rows: prices.length,
            reason: '일부 금액 또는 납부 일정을 확인해야 해요.',
          };
  }
  if (found.overview) fields.overview = { status: 'waiting', rows: confirmed.overview ?? 0 };
  for (const [name, rows] of Object.entries(longLease)) {
    state.stages.validation[name] = { accepted: rows.length, withheld: 0 };
    fields[name] = { status: 'waiting', rows: confirmed[name] ?? 0 };
  }
  if (found.incomeLimits)
    fields.incomeLimits = {
      status:
        !income.withheld && confirmed.incomeLimits === income.accepted.length
          ? 'published'
          : 'waiting',
      rows: confirmed.incomeLimits ?? 0,
    };
}

async function prepareSections({
  client,
  root,
  notice,
  lease,
  state,
  budget,
  jobRoot,
  cacheErrors,
  museDir,
}) {
  const main = await json(path.join(documentFolder(root, notice.pdfHash), 'extracted.json'));
  const annexes = notice.pdfAnnexes ?? [];
  const sheets = annexes.filter(({ format }) => format === 'xlsx');
  const sale = notice.kind.endsWith('분양');
  const fields = (state.fields ??= {});
  fields[sale ? 'rentTerms' : 'saleTerms'] = { status: 'not_applicable' };

  state.stages.parsing = {
    pdf: {
      status: main.status,
      pages: main.pageCount,
      incomeTables: main.pages.reduce(
        (total, { incomeTables }) => total + (incomeTables?.length ?? 0),
        0,
      ),
      errors: main.pages
        .filter(({ status }) => status === 'parse_error')
        .map(({ number, errorType }) => ({ number, errorType })),
      ocrPages: main.pages
        .filter(({ status }) => status === 'ocr_needed')
        .map(({ number }) => number),
    },
    annexErrors: cacheErrors,
  };
  if (!['published', 'not_applicable'].includes(fields.spreadsheetRent?.status)) {
    if (sale || (!sheets.length && !notice.pdfAnnexPending)) {
      fields.spreadsheetRent = { status: 'not_applicable' };
    } else if (
      spreadsheetScope(notice) &&
      !notice.documentRevision &&
      /(?:첨부|별첨|붙임).{0,45}(?:주택\s*(?:내역|목록)|공급\s*(?:대상\s*)?주택\s*목록)/u.test(
        main.pages.map(({ text }) => text).join('\n'),
      ) &&
      !cacheErrors[sheets[0].pdfHash]
    ) {
      const [sheet] = sheets;
      const parsed = await json(path.join(documentFolder(root, sheet.pdfHash), 'extracted.json'));
      const totals = main.pages.flatMap(({ attachedSupplyCount }) => attachedSupplyCount ?? []);
      const result = verifiedSpreadsheetSection(
        sheet,
        parsed,
        totals.length === 1 ? totals[0] : undefined,
      );
      const { section, withheld } = result;
      state.stages.parsing.xlsx = { status: 'parsed', households: result.households };
      state.stages.validation.spreadsheetRent = {
        accepted: section?.rows.length ?? 0,
        withheld,
        held: result.held,
        ...(!section && { code: 'spreadsheet_scope' }),
      };
      const confirmed = section
        ? await publishWorkerDetail(
            client,
            notice,
            lease,
            {
              pdfHash: notice.pdfHash,
              pdfUrl: notice.pdfUrl,
              annexes,
              sections: { spreadsheetRent: section },
            },
            { spreadsheetRent: { sheet: sheet.pdfHash, source: 'xlsx' } },
            state,
          )
        : {};
      fields.spreadsheetRent =
        section && !withheld && confirmed.spreadsheetRent === section.rows.length
          ? { status: 'published', rows: confirmed.spreadsheetRent }
          : {
              status: 'review',
              rows: confirmed.spreadsheetRent ?? 0,
              code: section ? 'evidence_mismatch' : 'spreadsheet_scope',
              reason: '별첨의 열, 단위 또는 조건을 확인할 수 없어요.',
            };
    } else {
      const code = Object.values(cacheErrors)[0]?.code ?? 'spreadsheet_scope';
      fields.spreadsheetRent = {
        status: 'review',
        code,
        reason: '별첨의 원문 또는 적용 범위를 확인해야 해요.',
      };
    }
    await saveQueue(client, notice.slug, lease, state);
  }

  await publishParsedSections({ client, notice, lease, fields, main, state });
  await saveQueue(client, notice.slug, lease, state);

  const requested = Object.keys(structuredMatchingFields).filter(
    (field) =>
      !['not_applicable', 'published'].includes(fields[field]?.status) &&
      (!notice.pdfAnnexPending || field === 'overview'),
  );
  if (!requested.length) return;
  if (budget.parserOnly && !museDir) {
    const code = state.stages.parsing.pdf.errors.length
      ? 'pdf_parse_error'
      : state.stages.parsing.pdf.ocrPages.length
        ? 'ocr_needed'
        : 'model_disabled';
    state.stages.extraction = { status: 'held', code, fields: requested };
    throw new Deferred('공식 파서로 확인한 항목을 처리했어요.');
  }

  const currentAnnexes = annexes.filter(
    ({ title, format, pdfHash }) =>
      title !== '정정 전 공식 공고문' && format !== 'xlsx' && !cacheErrors[pdfHash],
  );
  // Keep the full source version in the job while excluding superseded and XLSX pages from PDF claims.
  const ordered = [...currentAnnexes, ...annexes.filter((item) => !currentAnnexes.includes(item))];
  let ocrFailed = false;
  const parsed = await fullDocument(
    root,
    { ...notice, pdfAnnexes: ordered },
    main,
    true,
    () => {
      ocrFailed = true;
    },
    cacheErrors,
  );
  if (ocrFailed) state.stages.extraction = { status: 'held', code: 'ocr_needed' };
  const currentSources = parsed.sources.slice(0, currentAnnexes.length + 1);
  const pageNumbers = parsed.pages
    .filter(({ number }) =>
      currentSources.some(({ firstPage, lastPage }) => number >= firstPage && number <= lastPage),
    )
    .map(({ number }) => number);
  const scope = {
    full: true,
    fullVersion: structuredInputVersion,
    fields: Object.fromEntries(requested.map((field) => [field, pageNumbers])),
    routes: ['general', 'priority', 'accessible-general', 'accessible-priority', 'reduced-rent'],
  };

  // The manual CLI and worker use separate job directories and share only verified parser files.
  await mkdir(jobRoot, { recursive: true, mode: 0o700 });
  await writeFile(path.join(jobRoot, 'catalog.json'), JSON.stringify({ notices: [notice] }));
  const dir = await prepare(jobRoot, notice.slug, scope, notice.pdfHash, parsed);
  if (!dir) return;
  const job = await json(path.join(dir, 'job.json'));
  job.input.automatic = true;
  await writeFile(path.join(dir, 'job.json'), JSON.stringify(job));
  const batchId = (key) => `${notice.slug}/worker/batch/${key}`;
  let remainingForNotice = 2;
  const candidate = museDir
    ? await readMuseExtraction(museDir, job, notice, state.version)
    : await json(
        await run(jobRoot, dir, state.attempts ? 'sol' : 'luna', false, {
          beforeBatch: async (checkAuth) => {
            if (budget.remaining <= 0 || remainingForNotice <= 0 || Date.now() >= budget.deadline)
              throw new Deferred('이번 실행의 Codex 호출 한도에 도달했어요.', 'extraction_limit');
            await saveQueue(client, notice.slug, lease, state);
            if (!budget.authenticated) {
              try {
                checkAuth();
                budget.authenticated = true;
              } catch (error) {
                budget.remaining = 0;
                throw new StageFailure('extraction_auth', error.message);
              }
            }
            budget.remaining--;
            remainingForNotice--;
          },
          readBatch: async (key) => {
            const { data, error } = await client
              .from('myhome_detail_work')
              .select('record')
              .eq('work_id', batchId(key))
              .maybeSingle();
            if (error) throw new Error(error.message);
            return data?.record;
          },
          writeBatch: (key, record) =>
            recordDetailWork(client, batchId(key), notice.slug, 'candidate', record),
        }),
      );
  if (candidate.run.deferred)
    state.stages.extraction = { status: 'held', ...candidate.run.deferred };
  const published = {};
  const reviews = {};
  const outcomes = {};
  for (const field of requested) {
    const rows = candidate.output[field] ?? [];
    const { accepted, withheld: evidenceHolds } = verifyDetailRows(field, rows, job.input.pages);
    const rejectedRows = candidate.run.rejectedRows?.[field] ?? 0;
    const withheld = evidenceHolds + rejectedRows;
    const incomplete = Boolean(
      withheld ||
      candidate.run.deferred ||
      Object.keys(cacheErrors).length ||
      ocrFailed ||
      candidate.rejected[field] ||
      candidate.output.unresolved.some((item) => item.field === field) ||
      job.input.pages.some(
        ({ text, status }) => status === 'parse_error' || !/[가-힣A-Za-z]{2,}/u.test(text),
      ),
    );
    const priorValidation = state.stages.validation[field];
    state.stages.validation[field] = {
      ...priorValidation,
      accepted: (priorValidation?.accepted ?? 0) + accepted.length,
      withheld: (priorValidation?.withheld ?? 0) + withheld,
      ...(rejectedRows && { candidateRejected: rejectedRows }),
      ...(withheld && { code: evidenceHolds ? 'evidence_mismatch' : 'candidate_invalid' }),
    };
    if (accepted.length) {
      published[field] = accepted;
      reviews[field] = {
        partial: true,
        source: museDir ? 'muse' : 'pdf',
        ...(notice.pdfAnnexPending && field === 'overview' && { independentOfMissingAnnex: true }),
      };
    }
    const confirmed = [
      ...new Set([
        ...(fields[field]?.confirmed ?? []),
        ...accepted.map(({ evidence }) => evidence),
      ]),
    ];
    outcomes[field] =
      accepted.length && !incomplete
        ? { status: 'published', rows: confirmed.length }
        : {
            status: 'waiting',
            rows: Math.max(confirmed.length, fields[field]?.rows ?? 0),
            confirmed,
            reason: withheld
              ? '일부 행의 적용 대상, 값, 단위 또는 근거 위치가 일치하지 않아요.'
              : '공식 원문에서 항목과 전체 적용 범위를 확인하지 못했어요.',
          };
  }
  if (Object.keys(published).length) {
    const counts = await publishWorkerDetail(
      client,
      notice,
      lease,
      toPublishedDetail({
        ...job,
        sources: job.input.sources,
        sourceLocations: sourceLocations(job.input),
        fields: published,
        reviews,
      }),
      reviews,
      state,
    );
    for (const [field, rows] of Object.entries(published)) {
      if (counts[field] === rows.length) continue;
      outcomes[field] = {
        ...fields[field],
        status: 'waiting',
        code: 'publication_readback',
        reason: '현재 공고 버전에서 일부 게시 행을 확인하지 못했어요.',
      };
    }
  }
  Object.assign(fields, outcomes);
  if (candidate.run.deferred) {
    const { code, reason } = candidate.run.deferred;
    if (code === 'extraction_limit') throw new Deferred(reason, code);
    throw new StageFailure(code, reason);
  }
}

async function readMuseExtraction(directory, job, notice, version) {
  try {
    const file = path.join(directory, `${notice.slug}.json`);
    return checkMuseCandidate(job, notice, version, await json(file));
  } catch (error) {
    if (error.code === 'ENOENT')
      throw new Deferred('Muse 결과 파일을 기다리고 있어요.', 'muse_pending');
    throw new StageFailure('muse_candidate', error.message);
  }
}

async function readCatalog(client) {
  const { data, error } = await client
    .from('myhome_catalog')
    .select('snapshot')
    .eq('id', 1)
    .single();
  if (error) throw new Error(error.message);
  return data.snapshot.notices;
}

export async function readClaimedNotice(client, slug, saved, now, force = false) {
  const initial = (await readCatalog(client)).find((notice) => notice.slug === slug);
  if (!initial || initial.duplicateOf || initial.pdfStatus === 'cancelled') return undefined;
  const { nextAttempt } = matchingRecord(initial, saved);
  return !force && Date.parse(nextAttempt) > now ? undefined : initial;
}

async function processNotice(client, slug, options, budget) {
  const lease = randomUUID();
  const saved = await rpc(client, 'claim_myhome_detail', { target: slug, token: lease });
  if (saved === null) return null;
  const root = options.root;
  const jobRoot = path.join(root, 'worker', lease);
  let notice;
  let before;
  let after;
  let state = saved;
  try {
    // Another worker can finish this notice while the current run is processing earlier items.
    const initial = await readClaimedNotice(client, slug, saved, Date.now(), options.force);
    if (!initial) return null;
    notice = initial;
    state = {
      attempts: 0,
      ...matchingRecord(initial, saved),
      version: versionFor(initial),
      sourceKey: sourceKey(initial),
      tableRules,
      reasonCode: null,
      reason: null,
      stages: { source: { status: 'pending' }, validation: {} },
      lastAttempt: new Date().toISOString(),
    };
    // Refresh known notices on a longer cadence, and always recheck missing or changed originals.
    const recent = initial.checkedAt && Date.now() - Date.parse(initial.checkedAt) < day;
    if (!recent || !versionFor(initial) || initial.pdfAnnexPending) {
      notice = await refreshNotice(client, lease, initial, root);
    }
    if (notice.pdfStatus === 'cancelled') {
      state = { ...state, status: 'cancelled', nextAttempt: null };
    } else {
      const version = versionFor(notice);
      const previous = matchingRecord(notice, state);
      state = {
        attempts: 0,
        ...previous,
        tableRules,
        stages: state.stages,
        lastAttempt: state.lastAttempt,
        version,
        sourceKey: sourceKey(notice),
      };
      if (!version) throw new StageFailure('source_missing', '공식 PDF를 확보하지 못했어요.');
      try {
        before = await readCurrentDetail(client, notice);
      } catch (error) {
        throw new StageFailure('publication_readback', error.message);
      }
      state.stages.source = { status: 'version_confirmed', version };
      const cacheErrors = {};
      const onAnnexError = (document, error) => {
        cacheErrors[document.pdfHash] = {
          code: /파싱/u.test(error.message) ? 'parse_error' : 'source_missing',
          reason: error.message,
        };
      };
      try {
        await ensureDocumentCache(notice, root, onAnnexError);
      } catch {
        notice = await refreshNotice(client, lease, notice, root);
        if (!sameVersion(version, versionFor(notice)))
          throw new Deferred('공식 문서 버전이 갱신됐어요.', 'source_version_changed');
        await ensureDocumentCache(notice, root, onAnnexError);
      }
      state.stages.source.status = Object.keys(cacheErrors).length ? 'partial' : 'confirmed';
      await mkdir(jobRoot, { recursive: true, mode: 0o700 });
      await symlink(path.join(root, 'pdfs'), path.join(jobRoot, 'pdfs'), 'dir');
      await prepareSections({
        client,
        root,
        notice,
        lease,
        state,
        budget,
        jobRoot,
        cacheErrors,
        museDir: options.museDir,
      });
      const statuses = Object.values(state.fields ?? {}).map(({ status }) => status);
      if (Object.keys(cacheErrors).length) {
        throw new StageFailure(
          Object.values(cacheErrors)[0].code,
          '공식 별첨 확인을 완료하지 못했어요.',
        );
      }
      if (notice.pdfAnnexPending || statuses.includes('waiting')) {
        throw new Error('공식 원문이나 검증이 필요한 항목이 남아 있어요.');
      }
      state.status = statuses.includes('review') ? 'review' : 'complete';
      state.reason = null;
      state.reasonCode = null;
      state.nextAttempt = new Date(
        Date.now() + (priority(notice, options.today) === 3 ? 90 : 1) * day,
      ).toISOString();
    }
  } catch (error) {
    if (!notice) throw error;
    state.reason = error.message;
    state.reasonCode =
      error.code ??
      (state.stages.publication?.status === 'pending'
        ? 'publication_failed'
        : (state.stages.extraction?.code ??
          (['pending', 'version_confirmed'].includes(state.stages.source.status)
            ? /파싱/u.test(error.message)
              ? 'parse_error'
              : 'source_missing'
            : 'unresolved')));

    if (!(error instanceof Deferred)) state.attempts++;
    state.status = state.attempts >= options.retries ? 'review' : 'retry';
    const delay =
      state.status === 'review'
        ? (versionFor(notice) && !notice.pdfAnnexPending ? 30 : 7) * day
        : Math.min(day, options.retryDelay * 2 ** Math.max(0, state.attempts - 1));
    state.nextAttempt = new Date(Date.now() + delay).toISOString();
  } finally {
    if (notice && versionFor(notice)) {
      try {
        after = await readCurrentDetail(client, notice);
      } catch (error) {
        state.stages.publication = {
          status: 'failed',
          code: 'publication_readback',
          reason: error.message,
        };
      }
    }
    await rm(jobRoot, { force: true, recursive: true });
    await saveQueue(client, slug, lease, state, true);
  }
  const rows = (detail) =>
    Object.entries(detail?.sections ?? {}).flatMap(([field, section]) =>
      section.rows.map((row) => ({ field, row })),
    );
  const prior = rows(before);
  const current = rows(after);
  const existingRows = current.filter(({ field, row }) =>
    prior.some((entry) => entry.field === field && isDeepStrictEqual(entry.row.cells, row.cells)),
  ).length;
  return {
    slug,
    status: state.status,
    stages: state.stages,
    fields: Object.fromEntries(
      Object.entries(state.fields ?? {}).map(([key, field]) => [
        key,
        { status: field.status, rows: field.rows, code: field.code, reason: field.reason },
      ]),
    ),
    reasonCode: state.reasonCode ?? null,
    publishedRows: current.length,
    existingRows: before === undefined ? null : existingRows,
    newRows: before === undefined ? null : current.length - existingRows,
    ...(state.reason && { reason: state.reason }),
  };
}

function integerOption(key, fallback, min, max) {
  const value = Number(process.env[key] ?? fallback);
  if (!Number.isSafeInteger(value) || value < min || value > max)
    throw new Error(`${key}: ${min}–${max} 범위의 정수가 필요해요.`);
  return value;
}

async function main() {
  const args = process.argv.slice(2);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
  const client = createPublicationClient();
  if (args[0] === 'report') {
    console.log(
      JSON.stringify(
        await rpc(client, 'myhome_detail_processing_report', { as_of: today }),
        null,
        2,
      ),
    );
    return;
  }
  if (!['run', 'muse-jobs'].includes(args[0]))
    throw new Error(
      '사용법: process-details.mjs run [--notice=공고ID] [--muse-dir=경로] | muse-jobs [--notice=공고ID] | report',
    );
  const selected = args.find((arg) => arg.startsWith('--notice='))?.slice('--notice='.length);
  const museOption = args.find((arg) => arg.startsWith('--muse-dir'));
  const museDir = museOption?.slice('--muse-dir='.length);
  if (
    museOption &&
    (args[0] !== 'run' || !museOption.startsWith('--muse-dir=') || !museDir?.trim())
  )
    throw new Error('--muse-dir에는 Muse 결과 폴더를 지정해 주세요.');
  const root = path.resolve(process.env.MYHOME_DATA_DIR || '.cache/myhome');
  const options = {
    root,
    today,
    force: Boolean(selected),
    museDir: museDir ? path.resolve(museDir) : undefined,
    retries: integerOption('MYHOME_DETAIL_RETRIES', 3, 1, 10),
    retryDelay: integerOption('MYHOME_DETAIL_RETRY_MINUTES', 60, 1, 1440) * 60000,
  };
  const calls = integerOption('MYHOME_DETAIL_CODEX_CALLS', 6, 0, 12);
  const budget = {
    parserOnly: calls === 0,
    remaining: calls,
    deadline: Date.now() + integerOption('MYHOME_DETAIL_MINUTES', 30, 1, 40) * 60000,
  };
  const limit = integerOption('MYHOME_DETAIL_NOTICE_LIMIT', 6, 1, 30);
  const [catalog, records] = await Promise.all([readCatalog(client), readQueue(client)]);
  const notices = catalog.filter(({ slug }) => !selected || slug === selected);
  if (selected && !notices.length) throw new Error('운영 카탈로그에서 공고를 찾을 수 없어요.');
  const queue = selected
    ? new Map([...records].map(([slug, record]) => [slug, { ...record, nextAttempt: null }]))
    : records;
  const candidates = selectDetailNotices(notices, queue, today, Date.now());
  if (args[0] === 'muse-jobs') {
    const jobs = candidates.flatMap((notice) => {
      const version = versionFor(notice);
      return version && !notice.pdfAnnexPending ? [createMuseJob(notice, version)] : [];
    });
    console.log(
      JSON.stringify(
        { jobs: jobs.slice(0, limit), waitingForSource: candidates.length - jobs.length },
        null,
        2,
      ),
    );
    return;
  }
  const available = options.museDir
    ? new Set(
        (await readdir(options.museDir, { withFileTypes: true }))
          .filter((entry) => entry.isFile())
          .map(({ name }) => name),
      )
    : undefined;
  const pending = available
    ? [
        ...candidates.filter(({ slug }) => available.has(`${slug}.json`)),
        ...candidates.filter(
          (notice) =>
            !available.has(`${notice.slug}.json`) &&
            (!versionFor(notice) || notice.pdfAnnexPending),
        ),
      ]
    : candidates;
  const results = [];
  for (const notice of pending) {
    if (results.length >= limit || Date.now() >= budget.deadline) break;
    const result = await processNotice(client, notice.slug, options, budget);
    if (result) results.push(result);
  }
  const summary = results.reduce(
    (totals, result) => {
      if (result.publishedRows) totals.confirmed++;
      if (result.publishedRows && result.status !== 'complete') totals.partial++;
      if (result.status === 'complete') totals.completed++;
      totals.newRows += result.newRows ?? 0;
      totals.existingRows += result.existingRows ?? 0;
      for (const { accepted, withheld } of Object.values(result.stages.validation)) {
        totals.verifiedRows += accepted;
        totals.withheldRows += withheld;
      }
      if (!result.newRows) {
        const reason =
          result.reasonCode ?? (result.publishedRows ? 'already_published' : 'no_verified_rows');
        totals.noNewPublication[reason] = (totals.noNewPublication[reason] ?? 0) + 1;
      }
      return totals;
    },
    {
      confirmed: 0,
      partial: 0,
      completed: 0,
      newRows: 0,
      existingRows: 0,
      verifiedRows: 0,
      withheldRows: 0,
      noNewPublication: {},
    },
  );
  console.log(JSON.stringify({ summary, results }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
