import { createClient } from '@supabase/supabase-js';
import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rmdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { discoverBoardPdf, documentProvider, fetchDocument } from './provider-documents.mjs';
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
const notices = [
  { endpoint: 'rsdtRcritNtcList', kind: '임대', prefix: 'rent' },
  { endpoint: 'ltRsdtRcritNtcList', kind: '분양', prefix: 'sale' },
];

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
  return {
    correctionUrl: needsCorrection ? correction.href : null,
    cancelled: currentKind === '03',
    pdfUrl: candidates.length === 1 ? `${LH}/lhapply/lhFile.do?fileid=${candidates[0][1]}` : null,
    ...(annexes.length ? { annexes } : {}),
  };
}

function lhPanId(value) {
  const url = value && new URL(value);
  return url?.hostname === 'apply.lh.or.kr' ? url.searchParams.get('panId') : null;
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
          const { correctionUrl } = discoverLhPdf(url, html);
          // A temporary error or an unexpected detail page must not erase a verified relationship.
          if (correctionUrl) for (const notice of group) notice.lhCorrectionUrl = correctionUrl;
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
  }
  for (const notice of notices) {
    let target = links.get(notice.slug);
    const seen = new Set([notice.slug]);
    while (target && !seen.has(target.slug)) {
      const next = links.get(target.slug);
      if (!next) {
        notice.duplicateOf = target.slug;
        break;
      }
      seen.add(target.slug);
      target = next;
    }
  }
}

export async function processPdf(directory, bytes, parse) {
  if (bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('Attachment is not a PDF');
  return cacheDocument(directory, bytes, parse, 'pdf');
}

async function cacheDocument(directory, bytes, parse, extension) {
  const hash = createHash('sha256').update(bytes).digest('hex');
  const documentDir = path.join(directory, 'pdfs', hash);
  const original = path.join(documentDir, `original.${extension}`);
  const extracted = path.join(documentDir, 'extracted.json');
  await mkdir(documentDir, { recursive: true });
  const saved = await readJson(extracted, null);
  if (saved && (extension !== 'xlsx' || saved.schemaVersion === 3)) return { hash, result: saved };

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

async function readAttachment(response) {
  const max = MAX_ATTACHMENT_BYTES;
  if (Number(response.headers.get('content-length')) > max)
    throw new Error('공식 첨부 파일 용량 한도 초과');
  const chunks = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (total > max) throw new Error('공식 첨부 파일 용량 한도 초과');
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
  let html = await (await fetchDocument(officialUrl, 'lh')).text();
  let attachment = discoverLhPdf(officialUrl, html);
  const seen = new Set([officialUrl]);
  while (attachment.correctionUrl && !attachment.cancelled) {
    if (seen.has(attachment.correctionUrl) || seen.size >= 5)
      return { officialUrl, attachment: { pdfUrl: null }, correctionPending: true };
    officialUrl = attachment.correctionUrl;
    seen.add(officialUrl);
    html = await (await fetchDocument(officialUrl, 'lh')).text();
    attachment = discoverLhPdf(officialUrl, html);
  }
  const startsOn =
    notice.officialSource === 'lh' && readLhApplicationStart(html, notice.announceDate);
  if (startsOn && (!notice.endsOn || startsOn <= notice.endsOn)) notice.startsOn = startsOn;
  return { officialUrl, attachment, correctionPending: seen.size > 1 };
}

async function loadBoardDocument(notice, provider, originalUrl) {
  const detail = notice.detailUrl?.replace(/^http:/, 'https:');
  const pages = new Set([...(documentProvider(detail) === provider ? [detail] : []), originalUrl]);
  let failed;
  for (const officialUrl of pages) {
    try {
      const html = await (await fetchDocument(officialUrl, provider)).text();
      const attachment = discoverBoardPdf(officialUrl, html, provider);
      if (attachment.pdfUrl) return { officialUrl, attachment };
    } catch (error) {
      failed = error;
    }
  }
  if (failed) throw failed;
  return { officialUrl: originalUrl, attachment: { pdfUrl: null } };
}

export async function syncDocument(notice, directory) {
  const provider = documentProvider(notice.officialUrl);
  if (!provider) return { pdfStatus: 'manual', pdfUrl: null, pdfHash: null, extracted: null };

  const originalUrl = notice.officialUrl.replace(/^http:/, 'https:');
  const { officialUrl, attachment, correctionPending } =
    provider === 'lh'
      ? await loadLhDocument(notice, originalUrl)
      : await loadBoardDocument(notice, provider, originalUrl);
  const pdfUrl = attachment.pdfUrl;
  if (!pdfUrl || attachment.cancelled) {
    const pdfStatus = attachment.cancelled
      ? 'cancelled'
      : correctionPending
        ? 'correction_pending'
        : 'unavailable';
    return {
      pdfStatus,
      pdfUrl,
      pdfHash: null,
      pdfAnnexes: [],
      pdfAnnexPending: false,
      extracted: null,
      resolvedOfficialUrl: officialUrl,
    };
  }
  const { hash, result } = await processPdf(
    directory,
    await readAttachment(await fetchDocument(pdfUrl, provider, officialUrl)),
    runParser,
  );
  const pdfAnnexes = [];
  let pdfAnnexPending = false;
  for (const annex of attachment.annexes ?? []) {
    try {
      const bytes = await readAttachment(await fetchDocument(annex.pdfUrl, provider, officialUrl));
      const { hash: pdfHash } =
        annex.format === 'xlsx'
          ? await cacheDocument(
              directory,
              bytes,
              (name) => readDocument(name, './parse-annex.py'),
              'xlsx',
            )
          : await processPdf(directory, bytes, runParser);
      if (pdfHash !== hash && !pdfAnnexes.some((item) => item.pdfHash === pdfHash))
        pdfAnnexes.push({ ...annex, pdfHash });
    } catch (error) {
      pdfAnnexPending = true;
      console.warn(`${notice.slug} 별첨 수집 실패: ${error.message}`);
    }
  }
  return {
    pdfStatus: result.textPages ? 'parsed' : 'no_text',
    pdfUrl,
    pdfHash: hash,
    pdfAnnexes,
    pdfAnnexPending,
    extracted: result.sections,
    resolvedOfficialUrl: officialUrl,
  };
}

function shouldCheck(notice, today, now) {
  if (['manual', 'cancelled'].includes(notice.pdfStatus)) return false;
  if (!notice.checkedAt) return !notice.officialSource || !notice.endsOn || notice.endsOn >= today;
  if (notice.pdfStatus === 'failed')
    return now.getTime() - Date.parse(notice.checkedAt) >= 3_600_000;
  if (notice.endsOn && notice.endsOn < today && notice.pdfStatus !== 'correction_pending')
    return false;
  return now.getTime() - Date.parse(notice.checkedAt) >= DAY;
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
  if (publish) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secret) throw new Error('Supabase URL과 적재용 키가 필요합니다.');
    client = createClient(url, secret, { auth: { persistSession: false } });
    const { data, error } = await client
      .from('myhome_catalog')
      .select('snapshot')
      .eq('id', 1)
      .maybeSingle();
    if (error) throw new Error(`마이홈 게시 목록 조회 실패: ${error.message}`);
    published = data?.snapshot;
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
  const previous = [local, published]
    .filter(Boolean)
    .sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt));
  for (const snapshot of previous) {
    for (const notice of snapshot.notices) catalog.set(notice.slug, notice);
  }
  const { notices: merged, touched } = mergeNotices([...catalog.values()], fetched, official);
  const ordered = merged.sort(
    (a, b) =>
      (b.announceDate ?? '').localeCompare(a.announceDate ?? '') || a.slug.localeCompare(b.slug),
  );
  await consolidateLhCorrections(ordered, touched);
  const candidates = ordered
    .filter(({ slug }) => touched.has(slug))
    .filter((notice) =>
      selected.length
        ? selected.includes(notice.slug)
        : !notice.duplicateOf && shouldCheck(notice, today, now),
    )
    .sort(
      (a, b) =>
        Number(Boolean(a.checkedAt)) - Number(Boolean(b.checkedAt)) ||
        (a.checkedAt ?? '').localeCompare(b.checkedAt ?? ''),
    );
  const missing = selected.filter((slug) => !candidates.some((notice) => notice.slug === slug));
  if (missing.length) throw new Error(`동기화 대상 공고를 찾을 수 없습니다: ${missing.join(', ')}`);
  const checkedAt = now.toISOString();
  if (!selected.length) await updateBoardSchedules(ordered, touched, today, now);

  for (const notice of candidates.slice(0, parseLimit)) {
    try {
      Object.assign(notice, await syncDocument(notice, directory), { checkedAt });
    } catch (error) {
      Object.assign(notice, { pdfStatus: 'failed', checkedAt, extracted: null });
      console.warn(`${notice.slug}: ${error.message}`);
    }
  }
  const snapshot = { fetchedAt: checkedAt, notices: ordered };
  await writeAtomic(catalogPath, JSON.stringify(snapshot));
  if (client) {
    const { error } = await client.from('myhome_catalog').upsert({ id: 1, snapshot });
    if (error) throw new Error(`Supabase 게시 실패: ${error.message}`);
  }
  console.log(
    `마이홈 ${fetched.length}건 조회 · 기관 공고 ${official.length}건 조회 · 저장 ${ordered.length}건 · PDF 확인 ${Math.min(candidates.length, parseLimit)}건`,
  );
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
