import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import {
  isStructuredField,
  structuredInputVersion,
  structuredMatchingFields,
} from './structured-matching.mjs';

const runCommand = promisify(execFile);
const reviewedSource = fileURLToPath(
  new URL('../../entities/housing-notices/data/', import.meta.url),
);
const localOcr = fileURLToPath(new URL('./read-scanned-pages.swift', import.meta.url));
const textAvailable = (text) => /[가-힣A-Za-z]{2,}/u.test(text);
const fieldNames = ['eligibility', 'rent', 'schedule'];
const fullInputVersion = 2;
const pdfHashPattern = /^[a-f0-9]{64}$/;
const slugPattern = /^[\da-z-]+$/;
const normalize = (text) => text.normalize('NFKC').replace(/\s+/gu, '');

const headings = {
  eligibility:
    /(?:^|\n)\s*(?:[■□●▶※]|\d+(?:[-.]\d+)*[.)]?\s+)?\s*(?:입주자?\s*자격|신청\s*자격|신혼부부[·ㆍ・\s]*(?:한부모가족|신생아)|자격\s*요건|소득[·ㆍ・\s]*자산\s*기준|주거약자용|우선공급대상자)/u,
  rent: /(?:^|\n)\s*(?:[■□●▶]|\d+[.)]?\s+)?\s*(?:임대\s*조건|임대\s*대상\s*및\s*임대\s*조건|주택(?:형|별)\s*임대\s*조건)/u,
  schedule:
    /(?:^|\n)\s*(?:[■□●▶]|\d+[.)]?\s+)?\s*(?:공급\s*일정|청약\s*(?:신청|접수)\s*(?:일정|기간)|모집\s*일정|신청\s*및\s*접수\s*일정)/u,
};
const laterStage =
  /^(?:[■□●▶※]|\d+(?:[-.]\d+)*[.)]?\s*)*\s*(?:제출\s*서류|서류\s*제출|기타\s*유의사항|계약\s*안내|당첨자\s*발표|관련\s*항목\s*유의사항|공통\s*제출\s*서류|기타\s*제출\s*서류|(?:소득[·ㆍ・\s]*)?자산\s*산정\s*방법)/u;
const application = /청약\s*(?:신청|접수)|신청\s*접수|접수\s*기간/u;
const date = /(?:20\d\d\s*[.년/-]\s*)?\d{1,2}\s*[.월/-]\s*\d{1,2}\s*(?:[.일(\-/]|\b)/gu;
const time = /\b(?:[01]?\d|2[0-3]):[0-5]\d\b/gu;
const money = /\d{1,3}(?:,\d{3})+/gu;
const annex =
  /(?:첨부|별첨|붙임).{0,40}(?:주택내역|주택목록|공급주택목록)|(?:주택내역|주택목록|공급주택목록).{0,20}(?:참조|확인)/u;

function evidence(page) {
  const { text } = page;
  const compact = normalize(text);
  const later = laterStage.test(
    text
      .split('\n')
      .find((line) => line.trim())
      ?.trim() ?? '',
  );
  const applied = text.search(application);
  const applicationText =
    applied === -1 ? '' : text.slice(Math.max(0, applied - 170), applied + 1900);
  const periods = [...applicationText.matchAll(date)].length;
  const clocks = [...applicationText.matchAll(time)].length;
  const hasPricePair = text
    .split('\n')
    .some((line) => !/(?:예시|^\s*\d+\s*%)/u.test(line) && [...line.matchAll(money)].length >= 2);
  const rentHeader = /임대보증금/u.test(compact) && /월임대료|월세/u.test(compact);
  const table = /주택형|공급형|계약금|단위[:：]?천원/u.test(compact);
  const annexOnly = annex.test(compact) && !table;
  const dedicatedCriteria =
    (/(?:가산적용상세소득기준|가구원수.{0,45}월평균소득)/u.test(compact) &&
      /(?:만원|,\d{3}원)/u.test(compact)) ||
    (/[“"”]?주거약자[“"”]?란/u.test(compact) && /(?:고령자|장애인|상이등급)/u.test(compact));
  const criteria = [
    /(?:신혼부부|한부모가족|신생아가구).{0,34}(?:혼인|자녀|태아|입주자격|계층|지원대상)/u.test(
      compact,
    ),
    /무주택세대구성원|구성될세대/u.test(compact),
    /월평균소득|가구원수별.{0,16}소득|맞벌이.{0,20}\d+%/u.test(compact),
    /총자산.{0,45}(?:자동차|만원|,\d{3})|자동차가액.{0,20}(?:만원|이하)/u.test(compact),
    /주거약자용.{0,36}(?:요건|대상자)|우선공급대상자/u.test(compact),
  ].filter(Boolean).length;
  return {
    ...page,
    compact,
    eligibility:
      !later &&
      (dedicatedCriteria || (criteria >= 2 && (headings.eligibility.test(text) || criteria >= 3)))
        ? criteria + (dedicatedCriteria || headings.eligibility.test(text) ? 3 : 0)
        : 0,
    rent:
      !later && !annexOnly && rentHeader && hasPricePair && (headings.rent.test(text) || table)
        ? 3 + Number(headings.rent.test(text)) + Number(table)
        : 0,
    schedule:
      !later && applied !== -1 && periods >= 2 && clocks >= 2
        ? 3 + Number(headings.schedule.test(text)) * 2 + Number(/현장\s*(?:신청|접수)/u.test(text))
        : 0,
    annex: annex.test(compact),
  };
}

function selectPages(pages, field, limit) {
  return pages
    .filter((page) => page[field] > 0)
    .sort((a, b) => b[field] - a[field] || a.number - b.number)
    .slice(0, limit)
    .map(({ number }) => number)
    .sort((a, b) => a - b);
}

export function inferMatchingScope(parsed, covered = []) {
  const pages = parsed.pages.map(evidence);
  const fields = {};
  const held = {};
  const firstCriteria = pages.find((page) => page.eligibility > 0)?.number;
  const nextSchedule = pages.find(
    (page) => page.number > firstCriteria && page.schedule >= 5,
  )?.number;
  const hasDetailedSchedule = pages.some((page) => page.schedule >= 5);
  const anyText = pages.some(({ text }) => textAvailable(text));
  for (const [field, limit] of Object.entries({ eligibility: 7, rent: 3, schedule: 2 })) {
    if (covered.includes(field) || parsed.matching?.[field]?.length) continue;
    const eligiblePages = pages.filter(
      (page) =>
        (field !== 'eligibility' || nextSchedule === undefined || page.number < nextSchedule) &&
        (field !== 'schedule' || !hasDetailedSchedule || page.schedule >= 5),
    );
    const selected = selectPages(eligiblePages, field, limit);
    if (selected.length) fields[field] = selected;
    else
      held[field] = !anyText
        ? 'ocr_required'
        : field === 'rent' && pages.some((page) => page.annex)
          ? 'annex_required'
          : 'page_not_located';
  }

  const scopedText = pages
    .filter((page) => Object.values(fields).some((selected) => selected.includes(page.number)))
    .map(({ compact }) => compact)
    .join('\n');
  const routeNotes = { general: '공고에서 확인되는 기본 신청 경로' };
  const priority = /우선공급(?:대상자|자격|대상|신청)?/u.test(scopedText);
  const accessible = /주거약자용/u.test(scopedText);
  if (priority) routeNotes.priority = '원문에 별도로 명시된 우선공급';
  if (accessible) routeNotes['accessible-general'] = '주거약자용 일반공급';
  if (priority && accessible && /주거약자용.{0,35}우선공급/u.test(scopedText))
    routeNotes['accessible-priority'] = '별도로 명시된 주거약자용 우선공급';
  if (/수급자.{0,65}차상위계층/u.test(scopedText) && fields.rent)
    routeNotes['reduced-rent'] = '수급자·지원대상 한부모·차상위 전용 임대조건';
  const imagePage = pages
    .filter((page) => fields.rent?.includes(page.number))
    .sort((a, b) => b.rent - a.rent || a.number - b.number)[0]?.number;
  const scope = {
    fields,
    routes: Object.keys(routeNotes),
    routeNotes,
    imagePages: [
      ...new Set([
        ...(imagePage ? [imagePage] : []),
        ...pages
          .filter(
            (page) =>
              page.ocr && Object.values(fields).some((numbers) => numbers.includes(page.number)),
          )
          .map(({ number }) => number),
      ]),
    ].sort((a, b) => a - b),
  };
  return { scope, held };
}

async function optionalJson(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

async function entries(directory) {
  try {
    return await readdir(directory);
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function existingWork(root, notice, version, full) {
  const approved = new Set();
  const attempted = new Set();
  const pending = new Map();
  for (const entry of await entries(root)) {
    if (!entry.startsWith(`v${version}-`)) continue;
    const jobDir = path.join(root, entry);
    const job = await optionalJson(path.join(jobDir, 'job.json'));
    if (
      !job ||
      job.slug !== notice.slug ||
      job.pdfHash !== notice.pdfHash ||
      (job.documentRevision ?? null) !== (notice.documentRevision ?? null) ||
      Boolean(job.pdfAnnexPending) !== Boolean(notice.pdfAnnexPending) ||
      (job.input.full && !sameAnnexes(job.input.sources, notice))
    )
      continue;
    const candidate = await optionalJson(path.join(jobDir, 'luna-candidate.json'));
    const review = await optionalJson(path.join(jobDir, 'approved.json'));
    if (review?.pdfHash === notice.pdfHash && review.pdfUrl === notice.pdfUrl)
      for (const [field, rows] of Object.entries(review.fields ?? {}))
        if (Array.isArray(rows) && rows.length) approved.add(field);
    const files = candidate ? [] : await entries(jobDir);
    const fields = Object.keys(job.input.fields);
    const inputVersion = fields.some(isStructuredField) ? structuredInputVersion : fullInputVersion;
    for (const field of fields) {
      const outdatedEmptyCandidate =
        job.input.full &&
        (isStructuredField(field)
          ? job.input.fullVersion !== structuredInputVersion
          : job.input.fullVersion !== inputVersion && !candidate?.output?.[field]?.length);
      const scopedCandidateNeedsFullDocument =
        full &&
        !job.input.full &&
        !candidate?.output?.[field]?.length &&
        (candidate?.rejected?.[field] ||
          candidate?.output?.unresolved?.some((item) => item.field === field));
      if (
        (candidate && !outdatedEmptyCandidate && !scopedCandidateNeedsFullDocument) ||
        files.includes('luna.lock')
      )
        attempted.add(field);
      else if (!pending.has(field)) pending.set(field, job);
    }
  }
  return { approved, attempted, pending };
}

export function sameAnnexes(sources, notice) {
  const identities = (items) =>
    items.map(({ pdfHash, format }) => JSON.stringify([pdfHash, format ?? 'pdf'])).sort();
  return (
    JSON.stringify(identities(sources.slice(1))) ===
    JSON.stringify(identities(notice.pdfAnnexes ?? []))
  );
}

async function readScannedPages(source, hash, parsed, canRun, full = false) {
  const file = path.join(source, full ? 'matching-full-ocr-v1.json' : 'matching-ocr-v1.json');
  const cached = await optionalJson(file);
  if (!cached && !canRun) return { parsed, ran: false };
  let recognized = cached?.pdfHash === hash ? cached.pages : null;
  let ran = false;
  if (!recognized) {
    if (process.platform !== 'darwin' || !canRun) return { parsed, ran };
    const scanned = parsed.pages.filter(({ text }) => !textAvailable(text));
    const pages = (full ? scanned : scanned.slice(0, 12)).map(({ number }) => number);
    if (!pages.length) return { parsed, ran };
    const pdf = path.join(source, 'original.pdf');
    if (
      createHash('sha256')
        .update(await readFile(pdf))
        .digest('hex') !== hash
    )
      throw new Error('OCR 원본 PDF 해시가 달라요.');
    const moduleCache = path.join(tmpdir(), 'myhome-swift-clang');
    await mkdir(moduleCache, { recursive: true, mode: 0o700 });
    recognized = [];
    for (let index = 0; index < pages.length; index += 12) {
      const { stdout } = await runCommand(
        '/usr/bin/swift',
        [localOcr, pdf, ...pages.slice(index, index + 12).map(String)],
        {
          env: { ...process.env, CLANG_MODULE_CACHE_PATH: moduleCache },
          timeout: 90000,
          maxBuffer: 2 * 1024 * 1024,
        },
      );
      recognized.push(...JSON.parse(stdout));
    }
    const temporary = `${file}.${randomUUID()}.tmp`;
    await writeFile(temporary, JSON.stringify({ pdfHash: hash, pages: recognized }), {
      mode: 0o600,
    });
    await rename(temporary, file);
    ran = true;
  }
  const byNumber = new Map(recognized.map(({ number, text }) => [number, text]));
  return {
    ran,
    parsed: {
      ...parsed,
      pages: parsed.pages.map((page) => {
        const text = byNumber.get(page.number);
        return !textAvailable(page.text) && typeof text === 'string' && text.trim()
          ? { ...page, text, ocr: true }
          : page;
      }),
    },
  };
}

function isTarget(notice, today, includeClosed, includeSales) {
  return (
    !notice.duplicateOf &&
    (/^(?:임대|공공임대)$/u.test(notice.kind ?? '') ||
      (includeSales && /^(?:분양|공공분양)$/u.test(notice.kind ?? ''))) &&
    (/신혼|신생아|예비부부|미리내집/u.test(notice.title ?? '') ||
      /행복\s*주택/u.test(`${notice.title ?? ''} ${notice.supplyType ?? ''}`)) &&
    notice.pdfStatus !== 'cancelled' &&
    (includeClosed || !notice.endsOn || notice.endsOn >= today)
  );
}

export async function fullDocument(directory, notice, parsed, ocr, onOcrError, unavailable = {}) {
  const documents = [
    { title: notice.title, pdfHash: notice.pdfHash, pdfUrl: notice.pdfUrl },
    ...(notice.pdfAnnexes ?? []),
  ];
  const sources = [];
  const pages = [];
  for (const [index, document] of documents.entries()) {
    if (!pdfHashPattern.test(document.pdfHash)) throw new Error('공식 PDF 해시 형식 오류');
    if (Object.hasOwn(unavailable, document.pdfHash)) {
      sources.push({ ...document, firstPage: pages.length + 1, lastPage: pages.length });
      continue;
    }
    const source = path.join(directory, 'pdfs', document.pdfHash);
    let data = index === 0 ? parsed : await optionalJson(path.join(source, 'extracted.json'));
    if (!data?.pageCount || data.pages.length !== data.pageCount)
      throw new Error('공식 PDF의 전체 페이지 목록이 필요해요.');
    if (ocr && document.format !== 'xlsx') {
      try {
        ({ parsed: data } = await readScannedPages(source, document.pdfHash, data, true, true));
      } catch {
        onOcrError();
      }
    }
    const offset = pages.length;
    sources.push({ ...document, firstPage: offset + 1, lastPage: offset + data.pageCount });
    pages.push(
      ...data.pages.map((page) => ({
        ...page,
        number: offset + page.number,
        ...(document.format === 'xlsx' ? { format: 'xlsx' } : {}),
      })),
    );
  }
  return { ...parsed, pageCount: pages.length, pages, sources };
}

function structuredImages(pages) {
  const scored = pages
    .filter(({ format }) => format !== 'xlsx')
    .map(({ number, text }) => ({
      number,
      income: /소득기준|월평균소득/u.test(normalize(text))
        ? [...text.matchAll(/\d,\d{3},\d{3}\s*원/gu)].length
        : 0,
      schedule: /공급일정|모집일정|서류제출대상자/u.test(normalize(text))
        ? [...text.matchAll(/\d{1,2}:\d{2}/gu)].length
        : 0,
    }));
  const select = (key) =>
    scored
      .filter((p) => p[key] > 0)
      .sort((a, b) => b[key] - a[key])
      .slice(0, 2)
      .map(({ number }) => number);
  return new Set([...select('income'), ...select('schedule')]);
}

export async function discoverMatching(
  directory,
  {
    limit,
    today,
    includeClosed = false,
    includeSales = false,
    ocr = false,
    full = false,
    structured = false,
    includeLegacy = false,
    slug: selected,
    version,
    prepare,
  },
) {
  const catalog = await optionalJson(path.join(directory, 'catalog.json'));
  if (!catalog || catalog.verificationUnavailable || !Array.isArray(catalog.notices))
    throw new Error('최신 로컬 공고 카탈로그를 확인할 수 없어요.');
  const current = catalog.notices
    .filter(
      (notice) =>
        (!selected || notice.slug === selected) &&
        isTarget(notice, today, includeClosed, includeSales),
    )
    .sort(
      (a, b) =>
        Number(Boolean(a.endsOn && a.endsOn < today)) -
          Number(Boolean(b.endsOn && b.endsOn < today)) ||
        Number(Boolean(b.documentRevision)) - Number(Boolean(a.documentRevision)) ||
        (a.endsOn ?? '9999').localeCompare(b.endsOn ?? '9999') ||
        (b.announceDate ?? '').localeCompare(a.announceDate ?? '') ||
        a.slug.localeCompare(b.slug),
    );
  const jobs = [];
  const held = [];
  let deferred = 0;
  let ocrRemaining = 2;
  for (const notice of current) {
    const { slug, pdfHash, pdfUrl, pdfStatus } = notice;
    if (
      !slugPattern.test(slug) ||
      !['parsed', 'no_text'].includes(pdfStatus) ||
      notice.pdfOriginalPending ||
      !pdfHashPattern.test(pdfHash) ||
      !URL.canParse(pdfUrl) ||
      new URL(pdfUrl).protocol !== 'https:'
    ) {
      held.push({ slug, reason: 'official_pdf_unavailable' });
      continue;
    }
    try {
      const source = path.join(directory, 'pdfs', pdfHash);
      let parsed = await optionalJson(path.join(source, 'extracted.json'));
      if (!parsed) {
        held.push({ slug, pdfHash, reason: 'parser_cache_missing' });
        continue;
      }
      const work = await existingWork(
        path.join(directory, 'matching', slug, pdfHash),
        notice,
        version,
        full,
      );
      const stored = await optionalJson(path.join(reviewedSource, `${slug}-reviewed.json`));
      if (!notice.documentRevision && stored?.pdfHash === pdfHash && stored.pdfUrl === pdfUrl)
        for (const [field, rows] of Object.entries(stored.fields ?? {}))
          if (Array.isArray(rows) && rows.length) work.approved.add(field);
      const covered = [...work.approved, ...work.attempted];
      let inferred =
        structured && !includeLegacy
          ? { scope: { fields: {} }, held: {} }
          : inferMatchingScope(parsed, covered);
      if (
        !full &&
        ocr &&
        Object.values(inferred.held).some((reason) =>
          ['ocr_required', 'page_not_located'].includes(reason),
        ) &&
        parsed.pages.some(({ text }) => !textAvailable(text))
      ) {
        try {
          const scanned = await readScannedPages(source, pdfHash, parsed, ocrRemaining > 0);
          if (scanned.ran) ocrRemaining--;
          parsed = scanned.parsed;
          inferred = inferMatchingScope(parsed, covered);
        } catch {
          ocrRemaining--;
          held.push({ slug, pdfHash, reason: 'local_ocr_failed' });
        }
      }
      let { scope } = inferred;
      const reasons = { ...inferred.held };
      if (full) {
        const sale = /분양$/u.test(notice.kind);
        const requested = [
          ...(structured
            ? Object.keys(structuredMatchingFields).filter(
                (field) =>
                  !covered.includes(field) &&
                  (sale ? field !== 'rentTerms' : field !== 'saleTerms'),
              )
            : []),
          ...Object.keys(scope.fields).filter((field) => !sale || field !== 'rent'),
          ...Object.keys(reasons).filter(
            (field) =>
              (!sale || field !== 'rent') &&
              (reasons[field] !== 'annex_required' ||
                (notice.pdfAnnexes?.length && !notice.pdfAnnexPending)),
          ),
        ];
        if (notice.pdfAnnexPending && requested.includes('rent')) {
          requested.splice(requested.indexOf('rent'), 1);
          reasons.rent = 'annex_required';
        }
        for (const field of requested) delete reasons[field];
        if (requested.length) {
          if (jobs.length >= limit) {
            deferred++;
          } else {
            parsed = await fullDocument(directory, notice, parsed, ocr, () =>
              held.push({ slug, pdfHash, reason: 'local_ocr_failed' }),
            );
            const routeNotes = {
              general: '원문에 명시된 기본 신청 경로',
              priority: '별도로 명시된 우선공급',
              'accessible-general': '주거약자용 일반공급',
              'accessible-priority': '주거약자용 우선공급',
              'reduced-rent': '수급자·지원대상 한부모·차상위 전용 임대조건',
              ...scope.routeNotes,
            };
            const tableImages = structured ? structuredImages(parsed.pages) : new Set();
            scope = {
              full: true,
              fullVersion: structured ? structuredInputVersion : fullInputVersion,
              fields: Object.fromEntries(
                requested.map((field) => [
                  field,
                  parsed.pages
                    .filter((page) => field === 'rent' || page.format !== 'xlsx')
                    .map(({ number }) => number),
                ]),
              ),
              routes: Object.keys(routeNotes),
              routeNotes,
              imagePages: parsed.pages
                .filter(
                  ({ number, text, ocr: scanned, format }) =>
                    format !== 'xlsx' &&
                    (scanned ||
                      !textAvailable(text) ||
                      (requested.includes('rent') &&
                        /월\s*임대료|임대\s*보증금|월\s*세/u.test(text)) ||
                      tableImages.has(number)),
                )
                .map(({ number }) => number),
            };
          }
        }
        if (!requested.length || jobs.length >= limit) scope = { ...scope, fields: {} };
      }
      const awaitingReview = [
        ...(structured ? Object.keys(structuredMatchingFields) : []),
        ...(!structured || includeLegacy ? fieldNames : []),
      ].filter((field) => work.attempted.has(field) && !work.approved.has(field));
      if (awaitingReview.length)
        held.push({ slug, pdfHash, reason: 'candidate_pending_review', fields: awaitingReview });
      if (Object.keys(reasons).length)
        held.push({ slug, pdfHash, reason: 'source_scope_incomplete', fields: reasons });
      if (!Object.keys(scope.fields).length) continue;
      if (jobs.length >= limit) {
        deferred++;
        continue;
      }
      const field = Object.keys(scope.fields)[0];
      const pending = work.pending.get(field);
      const reusable =
        !full &&
        pending &&
        JSON.stringify(pending.input.imagePages ?? []) === JSON.stringify(scope.imagePages) &&
        Object.keys(pending.input.fields).every(
          (name) =>
            JSON.stringify(scope.fields[name]) === JSON.stringify(pending.input.fields[name]) &&
            work.pending.get(name) === pending,
        );
      const jobScope = reusable
        ? {
            fields: pending.input.fields,
            routes: pending.input.routes,
            routeNotes: pending.input.routeNotes,
            imagePages: pending.input.imagePages,
          }
        : scope;
      const jobDir = await prepare(directory, slug, jobScope, pdfHash, parsed);
      if (jobDir)
        jobs.push({
          slug,
          pdfHash,
          jobDir,
          fields: jobScope.fields,
          imagePages: jobScope.imagePages ?? [],
        });
    } catch (error) {
      held.push({ slug, pdfHash, reason: 'local_input_unavailable', detail: error.message });
    }
  }
  return { considered: current.length, jobs, held, deferred };
}
