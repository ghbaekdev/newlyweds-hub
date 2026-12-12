import { createClient } from '@supabase/supabase-js';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rmdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { housingDocuments } from '../../entities/housing-notices/lib/housingDocuments.ts';
import { isHousingDetailTarget } from '../../entities/housing-notices/lib/isHousingDetailTarget.ts';
import {
  discoverBoardPdf,
  documentProvider,
  fetchDocument,
  isHwpNotice,
} from './provider-documents.mjs';
import {
  enrichBoardNotice,
  fetchGhNotices,
  fetchLhNotices,
  fetchShNotices,
  mergeNotices,
  readLhApplicationStart,
  sameRecruitment,
} from './provider-notices.mjs';

const MYHOME = 'https://apis.data.go.kr/1613000/HWSPR02/';
const LH = 'https://apply.lh.or.kr';
const MAX_ATTACHMENT_BYTES = 32 * 1024 * 1024;
const DAY = 86_400_000;
const HWP_ONLY = 'HWP 공고문만 있어요.';
const verifiedPdf = (notice) => ['parsed', 'no_text'].includes(notice.pdfStatus);
const notices = [
  { endpoint: 'rsdtRcritNtcList', kind: '임대', prefix: 'rent' },
  { endpoint: 'ltRsdtRcritNtcList', kind: '분양', prefix: 'sale' },
];

export function createPublicationClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Supabase URL과 적재용 키가 필요합니다.');
  return createClient(url, key, { auth: { persistSession: false } });
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return fallback;
  }
}

async function writeAtomic(file, data) {
  const temp = `${file}.${randomUUID()}.tmp`;
  await writeFile(temp, data, { mode: 0o600 });
  await rename(temp, file);
}

export function discoverLhPdf(publicUrl, html) {
  const url = new URL(publicUrl);
  const currentId = html.match(/\bvar currPanId\s*=\s*['"](\d+)['"]/)?.[1];
  const currentKind = html.match(/\bvar currPanKdCd\s*=\s*['"](\d+)['"]/)?.[1];
  const needsCorrection =
    currentId && currentId !== url.searchParams.get('panId') && currentKind === '02';
  const correction = new URL(url);
  if (needsCorrection) {
    correction.searchParams.set('panId', currentId);
    correction.searchParams.set('panKdCd', currentKind);
  }
  const files = [
    ...html.matchAll(
      /<a\b[^>]*href=["']javascript:fileDownLoad\(['"](\d+)['"]\);?["'][^>]*>([^<]+\.(pdf|xlsx))\s*<\/a>/gi,
    ),
  ];
  const official = files.filter(
    ([, , name, extension]) =>
      extension.toLowerCase() === 'pdf' && /(?:모집\s*공고|공고문)/.test(name),
  );
  const corrected = official.filter(([, , name]) => /(?:정정|수정)/.test(name));
  const candidates = corrected.length ? corrected : official;
  const annexes = files
    .filter((file) => !official.includes(file))
    .filter(([, , name]) => /주택\s*(?:내역|목록|리스트)|임대\s*조건/u.test(name))
    .map(([, id, title, extension]) => ({
      title: title.trim(),
      pdfUrl: `${LH}/lhapply/lhFile.do?fileid=${id}`,
      ...(extension.toLowerCase() === 'xlsx' ? { format: 'xlsx' } : {}),
    }));
  const hwpOnly =
    !official.length &&
    [...html.matchAll(/<a\b[^>]*fileDownLoad\([^>]*>([^<]+)<\/a>/gi)].some(([, name]) =>
      isHwpNotice(name),
    );
  return {
    ...(hwpOnly && { hwpOnly }),
    correctionUrl: needsCorrection ? correction.href : null,
    cancelled: currentKind === '03',
    pdfUrl: candidates.length === 1 ? `${LH}/lhapply/lhFile.do?fileid=${candidates[0][1]}` : null,
    ...(annexes.length ? { annexes } : {}),
  };
}

function lhPanId(value) {
  const url = value && new URL(value);
  if (url?.hostname !== 'apply.lh.or.kr') return null;
  return (
    url.searchParams.get('panId') ?? url.searchParams.get('gv_param')?.match(/\bPAN_ID:(\d+)/i)?.[1]
  );
}

function lhRevision(url) {
  return `lh:${lhPanId(url)}`;
}

function correctionPending(url, revision = lhRevision(url)) {
  return {
    documentRevision: revision,
    pdfStatus: 'correction_pending',
    pdfUrl: null,
    pdfHash: null,
    pdfPageCount: undefined,
    documentIssue: undefined,
    pdfAnnexes: [],
    pdfAnnexPending: false,
    extracted: undefined,
    resolvedOfficialUrl: url,
    checkedAt: undefined,
    documentFailedAt: undefined,
    scheduleCheckedAt: undefined,
    housingCostOptions: undefined,
  };
}

export async function consolidateLhCorrections(notices, touched) {
  const byId = new Map();
  for (const notice of notices) {
    const id = lhPanId(notice.officialUrl);
    if (!id) continue;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(notice);
  }
  const candidates = [...byId.values()].filter((group) =>
    group.some((notice) => touched.has(notice.slug) && notice.noticeStatus === '정정공고중'),
  );
  for (let offset = 0; offset < candidates.length; offset += 5) {
    await Promise.all(
      candidates.slice(offset, offset + 5).map(async (group) => {
        const url = group[0].officialUrl.replace(/^http:/, 'https:');
        try {
          const html = await (await fetchDocument(url, 'lh')).text();
          const { correctionUrl, cancelled } = discoverLhPdf(url, html);
          // A temporary error or an unexpected detail page must not erase a verified relationship.
          for (const notice of group) {
            if (cancelled)
              Object.assign(notice, correctionPending(url), { pdfStatus: 'cancelled' });
            if (correctionUrl) notice.lhCorrectionUrl = correctionUrl;
          }
        } catch (error) {
          console.warn(`${group[0].slug} LH 정정 연결 조회 실패: ${error.message}`);
        }
      }),
    );
  }

  const links = new Map();
  for (const notice of notices) {
    const id = lhPanId(notice.officialUrl);
    const targetId = lhPanId(notice.lhCorrectionUrl);
    if (!targetId || id === targetId) continue;
    const targets = (byId.get(targetId) ?? []).filter((target) => !target.duplicateOf);
    const matching = targets.filter((target) => sameRecruitment(notice, target));
    const target =
      matching.length === 1
        ? matching[0]
        : byId.get(id)?.length === 1 && targets.length === 1
          ? targets[0]
          : undefined;
    if (target && !notice.duplicateOf) links.set(notice.slug, target);
    if (
      !target &&
      !notice.duplicateOf &&
      notice.documentRevision !== lhRevision(notice.lhCorrectionUrl)
    )
      Object.assign(notice, correctionPending(notice.lhCorrectionUrl));
  }
  const ancestors = new Map();
  for (const notice of notices) {
    let target = links.get(notice.slug);
    const seen = new Set([notice.slug]);
    while (target && !seen.has(target.slug)) {
      const next = links.get(target.slug);
      if (!next) {
        notice.duplicateOf = target.slug;
        if (!ancestors.has(target)) ancestors.set(target, []);
        ancestors.get(target).push(notice);
        break;
      }
      seen.add(target.slug);
      target = next;
    }
  }
  for (const [target, sources] of ancestors) {
    const original = sources.sort(
      (a, b) =>
        (a.announceDate ?? '').localeCompare(b.announceDate ?? '') || a.slug.localeCompare(b.slug),
    )[0];
    target.recruitmentId = target.recruitmentId ?? original.recruitmentId ?? original.slug;
    target.lhPreviousUrls = [...new Set(sources.map(({ officialUrl }) => officialUrl))].sort();
    const aliases = new Map((target.aliases ?? []).map((alias) => [alias.slug, alias]));
    for (const source of sources) {
      aliases.set(source.slug, { slug: source.slug, officialUrl: source.officialUrl });
      for (const alias of source.aliases ?? []) aliases.set(alias.slug, alias);
    }
    target.aliases = [...aliases.values()];
    if (
      target.pdfStatus !== 'cancelled' &&
      target.documentRevision !== lhRevision(target.officialUrl)
    ) {
      Object.assign(target, correctionPending(target.officialUrl));
      touched.add(target.slug);
    }
  }
}

function currentParserCache(saved, format, hash) {
  return (
    saved?.schemaVersion === (format === 'xlsx' ? 6 : 7) &&
    saved.documentHash === hash &&
    saved.status !== 'page_index'
  );
}

export async function processPdf(directory, bytes, parse) {
  if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('Attachment is not a PDF');
  return cacheText(directory, bytes, parse, 'pdf');
}

/** 원문과 쪽별 글자를 문서 해시로 보관한다. 같은 파일은 다시 읽지 않는다. */
async function cacheText(directory, bytes, parse, extension) {
  const hash = createHash('sha256').update(bytes).digest('hex');
  const folder = path.join(directory, 'pdfs', hash);
  const original = path.join(folder, `original.${extension}`);
  const text = path.join(folder, 'text.json');
  await mkdir(folder, { recursive: true });
  const saved = await readJson(text, null);
  if (saved) return { hash, result: saved };
  await writeAtomic(original, bytes);
  const result = await parse(original);
  await writeAtomic(text, JSON.stringify(result));
  return { hash, result };
}

const readText = (file) => readDocument(file, './parse-pdf.py', '--text');

/** 공고가 가리키는 원문의 글자. 캐시에 없으면 공식 주소에서 다시 받는다. */
export async function readDocumentText(directory, notice, document) {
  const saved = await readJson(
    path.join(directory, 'pdfs', document.documentHash, 'text.json'),
    null,
  );
  if (saved) return saved;
  const referer = notice.resolvedOfficialUrl ?? notice.officialUrl;
  const bytes = await readAttachment(
    await fetchDocument(document.url, documentProvider(referer), referer),
  );
  const { hash, result } = await cacheText(directory, bytes, readText, document.format);
  if (hash !== document.documentHash) throw new Error('공식 파일이 바뀌었거나 해시가 없어요.');
  return result;
}

/** 파일을 받아 해시와 쪽수를 확인한다. 받을 수 없으면 주소와 크기로 버전을 정한다. */
async function verifyAttachment(directory, file, provider, referer, allowLink) {
  const { pdfUrl, pdfBytes, format = 'pdf' } = file;
  let bytes = pdfBytes;
  try {
    bytes ??= await readAttachment(await fetchDocument(pdfUrl, provider, referer));
  } catch (error) {
    if (!allowLink && !(error instanceof AttachmentTooLarge)) throw error;
    const size = await fetchDocument(pdfUrl, provider, referer, 'HEAD')
      .then((response) => Number(response.headers.get('content-length')))
      .catch(() => 0);
    if (!size) throw error;
    const hash = createHash('sha256').update(`${pdfUrl}|${size}`).digest('hex');
    return { hash, linked: true, pageCount: null };
  }
  const { hash, result } =
    format === 'xlsx'
      ? await cacheText(directory, bytes, readText, format)
      : await processPdf(directory, bytes, readText);
  return { hash, pageCount: result.pageCount ?? null, textPages: result.textPages };
}

/** 예전 상세 처리(process-details)가 쓰는 추출 캐시 */
async function cacheDocument(directory, bytes, parse, extension) {
  const hash = createHash('sha256').update(bytes).digest('hex');
  const documentDir = path.join(directory, 'pdfs', hash);
  const original = path.join(documentDir, `original.${extension}`);
  const extracted = path.join(documentDir, 'extracted.json');
  await mkdir(documentDir, { recursive: true });
  await writeAtomic(original, bytes);
  const result = await parse(original);
  await writeAtomic(extracted, JSON.stringify(result));
  return { hash, result };
}

async function fetchMyhome(kind, startMonth, endMonth, key) {
  const grouped = new Map();
  const pageSize = 100;
  for (let page = 1; ; page++) {
    const url = new URL(kind.endpoint, MYHOME);
    url.search = new URLSearchParams({
      serviceKey: key,
      yearMtBegin: startMonth,
      yearMtEnd: endMonth,
      pageNo: String(page),
      numOfRows: String(pageSize),
    }).toString();

    let response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
    } catch {
      throw new Error(`마이홈 ${kind.endpoint} 요청 실패 (페이지 ${page})`);
    }
    if (!response.ok) throw new Error(`마이홈 ${kind.endpoint} HTTP ${response.status}`);
    const { response: result } = await response.json();
    const code = String(result?.header?.resultCode);
    const body = result?.body;
    if (!['0', '00', '0000'].includes(code) || !body || !Number.isFinite(Number(body.totalCount))) {
      throw new Error(`마이홈 ${kind.endpoint} 응답 오류 (코드 ${code})`);
    }
    const rows = body.item ? [body.item].flat() : [];
    for (const row of rows) {
      const id = String(row.pblancId ?? '');
      if (!/^\d+$/.test(id)) throw new Error('마이홈 공고 식별자가 누락됐습니다.');
      const slug = `${kind.prefix}-${id}`;
      const region = [row.brtcNm, row.signguNm].filter(Boolean).join(' ').trim();
      const existing = grouped.get(slug);
      if (existing) {
        if (region && !existing.regions.includes(region)) existing.regions.push(region);
        continue;
      }
      grouped.set(slug, {
        slug,
        kind: kind.kind,
        title: row.pblancNm,
        supplier: row.suplyInsttNm ?? '',
        supplyType: row.suplyTyNm ?? '',
        noticeStatus: row.sttusNm ?? '',
        regions: region ? [region] : [],
        announceDate: isoDate(row.rcritPblancDe),
        startsOn: isoDate(row.beginDe),
        endsOn: isoDate(row.endDe),
        officialUrl: validPublicUrl(row.url || row.pcUrl) ?? validPublicUrl(row.pcUrl),
      });
    }
    if (page * pageSize >= Number(body.totalCount)) return [...grouped.values()];
    if (!rows.length) throw new Error(`마이홈 ${kind.endpoint} 페이지 ${page}가 비어 있습니다.`);
  }
}

function validPublicUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function isoDate(value) {
  const compact = String(value ?? '').replace(/[-.]/g, '');
  return /^\d{8}$/.test(compact)
    ? `${compact.slice(0, 4)}-${compact.slice(4, 6)}-${compact.slice(6)}`
    : null;
}

class AttachmentTooLarge extends Error {
  message = '공식 첨부 파일 용량 한도 초과';
}

async function readAttachment(response) {
  const max = MAX_ATTACHMENT_BYTES;
  if (Number(response.headers.get('content-length')) > max) throw new AttachmentTooLarge();
  const chunks = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (total > max) throw new AttachmentTooLarge();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, total);
}

function readDocument(filename, script, ...options) {
  return new Promise((resolve, reject) => {
    const parser = fileURLToPath(new URL(script, import.meta.url));
    const child = spawn(process.env.MYHOME_PYTHON || 'python3', [parser, filename, ...options], {
      signal: AbortSignal.timeout(180_000),
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const chunks = [];
    child.stdout.on('data', (chunk) => chunks.push(chunk));
    child.once('error', reject);
    child.once('close', (code) => {
      if (code !== 0) {
        reject(new Error('문서 파싱 실패. Python 의존성과 원본 파일을 확인하세요.'));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (error) {
        reject(error);
      }
    });
  });
}

async function runParser(filename) {
  try {
    return await readDocument(filename, './parse-pdf.py');
  } catch {
    return readDocument(filename, './parse-pdf.py', '--page-index');
  }
}

async function loadLhDocument(notice, originalUrl) {
  let officialUrl = originalUrl;
  const verifiedLinks = [notice.resolvedOfficialUrl, notice.lhCorrectionUrl];
  const known = verifiedLinks.find((url) => lhPanId(url) && lhPanId(url) !== lhPanId(originalUrl));
  let html;
  try {
    html = await (await fetchDocument(officialUrl, 'lh')).text();
  } catch (error) {
    if (!known) throw error;
    html = '';
  }
  let attachment = discoverLhPdf(officialUrl, html);
  const seen = new Set([officialUrl]);
  const previous = new Map();
  if (
    known &&
    !attachment.cancelled &&
    (!attachment.correctionUrl ||
      notice.lhPreviousUrls?.some((url) => lhPanId(url) === lhPanId(attachment.correctionUrl)))
  )
    attachment.correctionUrl = known;
  while (attachment.correctionUrl && !attachment.cancelled) {
    if (seen.has(attachment.correctionUrl) || seen.size >= 5)
      return { officialUrl, attachment: { pdfUrl: null }, correctionPending: true };
    previous.set(officialUrl, attachment);
    officialUrl = attachment.correctionUrl;
    seen.add(officialUrl);
    try {
      html = await (await fetchDocument(officialUrl, 'lh')).text();
    } catch {
      return { officialUrl, attachment: { pdfUrl: null }, correctionPending: true };
    }
    attachment = discoverLhPdf(officialUrl, html);
  }
  const startsOn =
    notice.officialSource === 'lh' && readLhApplicationStart(html, notice.announceDate);
  if (seen.size > 1) {
    notice.startsOn = null;
    notice.endsOn = null;
  }
  if (startsOn && (!notice.endsOn || startsOn <= notice.endsOn)) notice.startsOn = startsOn;
  let previousPending = false;
  for (const url of notice.lhPreviousUrls ?? []) {
    if (seen.has(url)) continue;
    try {
      previous.set(url, discoverLhPdf(url, await (await fetchDocument(url, 'lh')).text()));
    } catch {
      previousPending = true;
    }
  }
  const previousAnnexes = [...previous].flatMap(([referer, document]) => {
    if (!document.pdfUrl) previousPending = true;
    return [
      ...(document.pdfUrl
        ? [{ title: '정정 전 공식 공고문', pdfUrl: document.pdfUrl, referer }]
        : []),
      ...(document.annexes ?? []).map((annex) => ({ ...annex, referer })),
    ];
  });
  return {
    officialUrl,
    attachment,
    correctionPending: seen.size > 1 || Boolean(notice.lhPreviousUrls?.length),
    previousPending,
    previousAnnexes,
    previousUrls: [...new Set([...(notice.lhPreviousUrls ?? []), ...previous.keys()])].sort(),
  };
}

async function loadBoardDocument(notice, provider, originalUrl) {
  const detail = notice.detailUrl?.replace(/^http:/, 'https:');
  const pages = new Set([...(documentProvider(detail) === provider ? [detail] : []), originalUrl]);
  let failed;
  let hwpOnly = false;
  for (const officialUrl of pages) {
    try {
      if (/\.pdf$/iu.test(new URL(officialUrl).pathname))
        return { officialUrl, attachment: { pdfUrl: officialUrl } };
      const html = await (await fetchDocument(officialUrl, provider)).text();
      const attachment = discoverBoardPdf(officialUrl, html, provider);
      hwpOnly ||= Boolean(attachment.hwpOnly);
      if (notice.documentRevision?.startsWith(`${provider}:`) && !attachment.revisionLabel)
        continue;
      if (attachment.equivalentPdfUrls) {
        const [firstUrl, secondUrl] = attachment.equivalentPdfUrls;
        const [first, second] = await Promise.all(
          [firstUrl, secondUrl].map(async (url) =>
            readAttachment(await fetchDocument(url, provider, officialUrl)),
          ),
        );
        if (first.equals(second)) {
          return { officialUrl, attachment: { ...attachment, pdfUrl: firstUrl, pdfBytes: first } };
        }
      }
      if (attachment.pdfUrl || attachment.revisionLabel) return { officialUrl, attachment };
    } catch (error) {
      failed = error;
    }
  }
  if (failed) throw failed;
  return { officialUrl: originalUrl, attachment: { pdfUrl: null, hwpOnly } };
}

function portalReference(notice) {
  const [slug] = [notice.slug, ...(notice.aliases ?? []).map((alias) => alias.slug)].filter(
    (value) => /^(rent|sale)-\d+$/u.test(value),
  );
  if (!slug) return undefined;
  const [kind, id] = slug.split('-');
  const page = kind === 'rent' ? 'selectRsdtRcritNtcDetailView' : 'selectLttotHouseDetailView';
  return `https://www.myhome.go.kr/hws/portal/sch/${page}.do?pblancId=${id}`;
}

async function loadOfficialDocument(notice) {
  const portal =
    !verifiedPdf(notice) && !notice.documentRevision ? portalReference(notice) : undefined;
  const urls = [notice.officialUrl, notice.resolvedOfficialUrl, notice.detailUrl, portal];
  let result;
  let failed;
  for (const url of new Set(urls.filter((value) => documentProvider(value)))) {
    const provider = documentProvider(url);
    const original = url.replace(/^http:/, 'https:');
    try {
      const found =
        provider === 'lh'
          ? await loadLhDocument(notice, original)
          : await loadBoardDocument(notice, provider, original);
      if (!result?.attachment.hwpOnly) result = { ...found, provider };
      if (
        found.attachment.pdfUrl ||
        found.attachment.cancelled ||
        found.correctionPending ||
        found.attachment.revisionLabel
      )
        return { ...found, provider };
    } catch (error) {
      failed = error;
    }
  }
  if (failed && !result) throw failed;
  return result;
}

export async function syncDocument(notice, directory, onRevision = () => {}) {
  const official = await loadOfficialDocument(notice);
  if (!official) return { pdfStatus: 'manual', pdfUrl: null, pdfHash: null, extracted: null };
  const {
    provider,
    officialUrl,
    attachment,
    correctionPending: corrected,
    previousPending,
    previousAnnexes = [],
    previousUrls,
  } = official;
  const pdfUrl = attachment.pdfUrl;
  const revision = corrected
    ? lhRevision(officialUrl)
    : attachment.revisionLabel
      ? `${provider}:${attachment.revisionLabel}`
      : notice.documentRevision;
  if (revision && revision !== notice.documentRevision)
    await onRevision(correctionPending(officialUrl, revision));
  if (!pdfUrl || attachment.cancelled) {
    const pdfStatus = attachment.cancelled
      ? 'cancelled'
      : corrected || attachment.revisionLabel || notice.pdfStatus === 'correction_pending'
        ? 'correction_pending'
        : 'unavailable';
    return {
      pdfStatus,
      pdfUrl,
      pdfHash: null,
      pdfAnnexes: [],
      pdfAnnexPending: false,
      extracted: undefined,
      documentIssue: attachment.hwpOnly ? HWP_ONLY : undefined,
      resolvedOfficialUrl: officialUrl,
      ...(revision && { documentRevision: revision }),
    };
  }
  let main;
  try {
    main = await verifyAttachment(
      directory,
      attachment,
      provider,
      officialUrl,
      !verifiedPdf(notice),
    );
  } catch (error) {
    if (corrected || attachment.revisionLabel) return correctionPending(officialUrl, revision);
    throw error;
  }
  const { hash } = main;
  const sameVersion = hash === notice.pdfHash && revision === notice.documentRevision;
  const cachedOriginal =
    previousPending &&
    sameVersion &&
    !notice.pdfOriginalPending &&
    notice.pdfAnnexes?.some(({ title }) => title === '정정 전 공식 공고문');
  const pdfAnnexes = cachedOriginal ? [...notice.pdfAnnexes] : [];
  let pdfAnnexPending = Boolean((previousPending && !cachedOriginal) || attachment.missingOriginal);
  let pdfOriginalPending = pdfAnnexPending;
  for (const { referer, ...annex } of [...(attachment.annexes ?? []), ...previousAnnexes]) {
    try {
      const { hash: pdfHash, pageCount } = await verifyAttachment(
        directory,
        annex,
        provider,
        referer ?? officialUrl,
        main.linked,
      );
      if (pdfHash !== hash && !pdfAnnexes.some((item) => item.pdfHash === pdfHash))
        pdfAnnexes.push({ ...annex, pdfHash, pageCount });
    } catch (error) {
      const prior =
        hash === notice.pdfHash && revision === notice.documentRevision
          ? notice.pdfAnnexes?.find(({ pdfUrl }) => pdfUrl === annex.pdfUrl)
          : undefined;
      if (prior && !pdfAnnexes.some(({ pdfHash }) => pdfHash === prior.pdfHash))
        pdfAnnexes.push(prior);
      if (!prior) pdfAnnexPending = true;
      if (!prior && annex.title === '정정 전 공식 공고문') pdfOriginalPending = true;
      console.warn(`${notice.slug} 별첨 수집 실패: ${error.message}`);
    }
  }
  return {
    pdfStatus: main.linked ? 'linked' : main.textPages ? 'parsed' : 'no_text',
    documentIssue: undefined,
    pdfUrl,
    pdfHash: hash,
    pdfPageCount: main.pageCount,
    pdfAnnexes,
    pdfAnnexPending,
    pdfOriginalPending,
    ...(previousUrls?.length && { lhPreviousUrls: previousUrls }),
    extracted: undefined,
    resolvedOfficialUrl: officialUrl,
    ...(revision && { documentRevision: revision }),
  };
}

export async function ensureDocumentCache(notice, directory, onAnnexError) {
  const referer = notice.resolvedOfficialUrl ?? notice.officialUrl;
  const provider = documentProvider(referer);
  for (const document of [notice, ...(notice.pdfAnnexes ?? [])]) {
    const { pdfHash, pdfUrl, format = 'pdf' } = document;
    try {
      if (!/^[a-f0-9]{64}$/.test(pdfHash)) throw new Error('공식 문서 해시 형식 오류');
      const folder = path.join(directory, 'pdfs', pdfHash);
      const original = path.join(folder, `original.${format}`);
      const saved = await readJson(path.join(folder, 'extracted.json'), null);
      const local = await readFile(original).catch((error) => {
        if (error.code !== 'ENOENT') throw error;
        return null;
      });
      if (local && createHash('sha256').update(local).digest('hex') !== pdfHash)
        throw new Error('로컬 공식 원문 해시가 달라요.');
      if (local && currentParserCache(saved, format, pdfHash)) continue;
      const bytes = local ?? (await readAttachment(await fetchDocument(pdfUrl, provider, referer)));
      if (createHash('sha256').update(bytes).digest('hex') !== pdfHash)
        throw new Error('공식 파일이 변경되어 카탈로그를 다시 확인해야 해요.');
      if (format === 'xlsx')
        await cacheDocument(
          directory,
          bytes,
          (file) => readDocument(file, './parse-annex.py'),
          format,
        );
      else await cacheDocument(directory, bytes, runParser, 'pdf');
    } catch (error) {
      if (document === notice || !onAnnexError) throw error;
      onAnnexError(document, error);
    }
  }
}

const koreanDate = (value) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date(value));

function shouldCheck(notice, now) {
  if (notice.pdfStatus === 'manual') return false;
  if (notice.documentFailedAt || !notice.checkedAt) return true;
  if (['failed', 'correction_pending'].includes(notice.pdfStatus)) return true;
  if (verifiedPdf(notice) && notice.pdfPageCount === undefined) return true;
  return koreanDate(notice.checkedAt) !== koreanDate(now);
}

/** 원문을 확인할 공고. 이번 조회에 나온 상세 정리 대상 중 오늘 확인하지 않은 것이다. */
export function documentCandidates(notices, touched, now) {
  return notices
    .filter(
      (notice) =>
        touched.has(notice.slug) &&
        isHousingDetailTarget(notice, null, now.getTime()) &&
        shouldCheck(notice, now),
    )
    .sort(
      (a, b) =>
        Number(b.pdfStatus === 'correction_pending') -
          Number(a.pdfStatus === 'correction_pending') ||
        Number(Boolean(a.checkedAt)) - Number(Boolean(b.checkedAt)) ||
        (a.endsOn ?? '9999').localeCompare(b.endsOn ?? '9999'),
    );
}

/** 상세 정리 대상의 기관별 원문 확보 현황과 확보하지 못한 이유 */
export function documentReport(notices, now) {
  const counts = {};
  const missing = [];
  for (const notice of notices) {
    if (!isHousingDetailTarget(notice, null, now.getTime())) continue;
    const provider = notice.officialSource ?? 'myhome';
    const count = (counts[provider] ??= { target: 0, ready: 0, linked: 0 });
    count.target++;
    if (housingDocuments(notice).length) count.ready++;
    else
      missing.push({
        slug: notice.slug,
        status: notice.pdfStatus,
        reason:
          notice.documentIssue ??
          (notice.pdfAnnexPending ? '별첨을 확보하지 못했어요.' : '공고문 PDF를 찾지 못했어요.'),
      });
    if (notice.pdfStatus === 'linked') count.linked++;
  }
  return { counts, missing };
}

export function recordDocumentFailure(notice, checkedAt, reason) {
  if (verifiedPdf(notice) || ['linked', 'correction_pending'].includes(notice.pdfStatus)) {
    notice.documentFailedAt = checkedAt;
  } else {
    Object.assign(notice, { pdfStatus: 'failed', checkedAt, extracted: undefined });
  }
  if (reason) notice.documentIssue = reason;
}

async function updateBoardSchedules(ordered, touched, today, now) {
  for (const source of ['sh', 'gh']) {
    const candidates = ordered
      .filter(
        (notice) =>
          notice.officialSource === source &&
          touched.has(notice.slug) &&
          notice.pdfStatus !== 'cancelled' &&
          (!notice.endsOn || notice.endsOn >= today || !notice.scheduleCheckedAt) &&
          (!notice.scheduleCheckedAt || now - Date.parse(notice.scheduleCheckedAt) >= 7 * DAY),
      )
      .sort((a, b) => (a.scheduleCheckedAt ?? '').localeCompare(b.scheduleCheckedAt ?? ''))
      .slice(0, 12);
    for (let offset = 0; offset < candidates.length; offset += 3) {
      await Promise.all(
        candidates.slice(offset, offset + 3).map(async (notice) => {
          try {
            const enriched = await enrichBoardNotice(notice);
            Object.assign(notice, enriched, { scheduleCheckedAt: now.toISOString() });
          } catch (error) {
            console.warn(`${notice.slug} 접수 일정 확인 실패: ${error.message}`);
          }
        }),
      );
    }
  }
}

export async function sync(directory, parseLimit, publish, selected) {
  const configured = process.env.DATA_GO_KR_SERVICE_KEY?.trim();
  if (!configured) throw new Error('DATA_GO_KR_SERVICE_KEY가 필요합니다.');
  const key = decodeURIComponent(configured);
  const now = new Date();
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now);
  const [year, month] = today.split('-').map(Number);
  const startMonth = new Date(Date.UTC(year, month - 6, 1))
    .toISOString()
    .slice(0, 7)
    .replace('-', '');
  const endMonth = today.slice(0, 7).replace('-', '');
  const catalogPath = path.join(directory, 'catalog.json');
  const local = await readJson(catalogPath, null);
  let client;
  let published;
  let publicationRevision = null;
  if (publish) {
    client = createPublicationClient();
    const { data, error } = await client
      .from('myhome_catalog')
      .select('snapshot,write_revision')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw new Error(`마이홈 게시 목록 조회 실패: ${error.message}`);
    published = data?.snapshot;
    publicationRevision = data?.write_revision ?? null;
  }
  const from = `${startMonth.slice(0, 4)}-${startMonth.slice(4)}-01`;
  const [myhome, providers] = await Promise.all([
    Promise.all(notices.map((kind) => fetchMyhome(kind, startMonth, endMonth, key))),
    Promise.allSettled([
      fetchShNotices(from),
      fetchGhNotices(from),
      fetchLhNotices(key, from, today),
    ]),
  ]);
  const official = providers.flatMap((result, index) => {
    const provider = ['SH', 'GH', 'LH'][index];
    if (result.status === 'fulfilled') {
      console.log(`${provider} 공고 ${result.value.length}건 조회`);
      return result.value;
    }
    console.warn(`${provider} 공고 조회 실패: ${result.reason.message}`);
    return [];
  });
  const fetched = myhome.flat();
  const catalog = new Map();
  const previous = [local, published].filter(Boolean);
  for (const snapshot of previous) {
    for (const notice of snapshot.notices) catalog.set(notice.slug, notice);
  }
  const { notices: merged, touched } = mergeNotices([...catalog.values()], fetched, official);
  const ordered = merged.sort(
    (a, b) =>
      (b.announceDate ?? '').localeCompare(a.announceDate ?? '') || a.slug.localeCompare(b.slug),
  );
  await consolidateLhCorrections(ordered, touched);
  const checkedAt = now.toISOString();
  const readModel = () => ({
    fetchedAt: checkedAt,
    notices: ordered.map((item) => {
      const notice = { ...item };
      delete notice.extracted;
      return notice;
    }),
  });
  const publishCatalog = async () => {
    if (!client) return;
    const { data, error } = await client.rpc('replace_myhome_catalog', {
      expected_revision: publicationRevision,
      next_snapshot: readModel(),
    });
    if (error) throw new Error(`Supabase 게시 실패: ${error.message}`);
    if (!data)
      throw new Error('다른 작업이 카탈로그를 갱신했어요. 최신 목록으로 다시 실행해 주세요.');
    publicationRevision = data;
  };
  const changed = (notice) =>
    catalog.get(notice.slug)?.documentRevision !== notice.documentRevision ||
    (notice.pdfStatus === 'cancelled' && catalog.get(notice.slug)?.pdfStatus !== 'cancelled');
  const changes = ordered.filter(changed).length;
  if (changes) await publishCatalog();
  const candidates = selected.length
    ? ordered.filter(({ slug }) => touched.has(slug) && selected.includes(slug))
    : documentCandidates(ordered, touched, now);
  const missing = selected.filter((slug) => !candidates.some((notice) => notice.slug === slug));
  if (missing.length) throw new Error(`동기화 대상 공고를 찾을 수 없습니다: ${missing.join(', ')}`);
  if (!selected.length) await updateBoardSchedules(ordered, touched, today, now);

  let failures = 0;
  for (const notice of candidates.slice(0, parseLimit)) {
    let result;
    try {
      result = await syncDocument(notice, directory, async (pending) => {
        Object.assign(notice, pending);
        await publishCatalog();
      });
    } catch (error) {
      recordDocumentFailure(notice, checkedAt, error.message);
      failures++;
      console.warn(`${notice.slug}: ${error.message}`);
      continue;
    }
    if (
      verifiedPdf(notice) &&
      notice.documentRevision === result.documentRevision &&
      ['unavailable', 'correction_pending'].includes(result.pdfStatus)
    ) {
      recordDocumentFailure(notice, checkedAt);
      failures++;
    } else {
      const newRevision =
        result.documentRevision && result.documentRevision !== notice.documentRevision;
      Object.assign(notice, result, { checkedAt, documentFailedAt: undefined });
      if (newRevision || result.pdfStatus === 'cancelled') await publishCatalog();
    }
  }
  const snapshot = { fetchedAt: checkedAt, notices: ordered };
  await publishCatalog();
  await writeAtomic(catalogPath, JSON.stringify(snapshot));
  console.log(
    `마이홈 ${fetched.length}건 조회 · 기관 공고 ${official.length}건 조회 · 저장 ${ordered.length}건 · 신규 ${ordered.filter(({ slug }) => !catalog.has(slug)).length}건 · 정정·취소 ${changes}건 · PDF 확인 ${Math.min(candidates.length, parseLimit)}건 · 수집 실패 ${failures}건`,
  );
  const { counts, missing: withoutDocuments } = documentReport(ordered, now);
  console.table(counts);
  if (withoutDocuments.length) console.table(withoutDocuments);
}

async function main() {
  const directory = path.resolve(process.env.MYHOME_DATA_DIR || '.cache/myhome');
  const limit = Number(process.env.MYHOME_PARSE_LIMIT ?? '10');
  if (!Number.isSafeInteger(limit) || limit < 0)
    throw new Error('MYHOME_PARSE_LIMIT는 0 이상의 정수여야 합니다.');
  const lock = path.join(directory, 'sync.lock');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  try {
    await mkdir(lock);
  } catch (error) {
    if (error.code === 'EEXIST')
      throw new Error('마이홈 동기화가 실행 중입니다. 중단된 작업이라면 sync.lock을 확인하세요.');
    throw error;
  }
  try {
    const selected = process.argv
      .slice(2)
      .filter((argument) => argument.startsWith('--notice='))
      .map((argument) => argument.slice('--notice='.length));
    await sync(directory, limit, process.argv.includes('--publish'), selected);
  } finally {
    await rmdir(lock);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
