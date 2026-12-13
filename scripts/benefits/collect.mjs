#!/usr/bin/env node
// 보조금24에서 청년 현금·이용권 혜택 후보를 받아 data/benefits.sources.json에 합친다.
//   node --env-file=.env.local scripts/benefits/collect.mjs
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { fetchConditions, fetchDetail, fetchServiceList, sleep } from './gov24.mjs';
import { mergeSources, serializeData } from './merge.mjs';

const SOURCES_PATH = 'data/benefits.sources.json';
const CANDIDATES_PATH = '.cache/benefits/youth-candidates.json';
const MAX_CANDIDATES = 600;
const CONCURRENCY = 2;
const REQUEST_GAP_MS = 100;
const PROGRESS_EVERY = 50;
const AGE_FROM_CODE = 'JA0110';
const AGE_TO_CODE = 'JA0111';

const YOUTH_PATTERN = /청년|만\s?(19|18)\s?세\s?(이상\s?)?[~∼-]\s?(만\s?)?(34|39)\s?세/;
const YOUTH_FIELDS = ['서비스명', '서비스목적요약', '지원대상', '선정기준', '지원내용'];
const WANTED_AREAS = ['주거·자립', '생활안정', '고용·창업'];
const WANTED_SUPPORT = ['현금', '이용권'];

export function isYouthCandidate(service) {
  const text = YOUTH_FIELDS.map((f) => service[f] ?? '').join('\n');
  if (!YOUTH_PATTERN.test(text)) return false;
  if (!WANTED_AREAS.includes(service.서비스분야)) return false;
  return WANTED_SUPPORT.some((w) => (service.지원유형 ?? '').includes(w));
}

export function sourceHash(record) {
  const text = ['서비스명', '지원대상', '선정기준', '지원내용', '신청기한']
    .map((k) => record[k] ?? '')
    .join('\n');
  return createHash('sha256').update(text).digest('hex').slice(0, 16);
}

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v));

/** serviceList 행과 serviceDetail을 합쳐(상세 우선) 기존 sources 항목과 같은 키로 만든다 */
export function toSource(service, detail, conditions) {
  const d = { ...service, ...(detail ?? {}) };
  const record = {
    service_id: service.서비스ID,
    서비스명: d.서비스명 ?? null,
    소관기관명: d.소관기관명 ?? null,
    소관기관유형: d.소관기관유형 ?? null,
    지원유형: d.지원유형 ?? null,
    서비스분야: d.서비스분야 ?? null,
    서비스목적: d.서비스목적 ?? d.서비스목적요약 ?? null,
    지원대상: d.지원대상 ?? null,
    선정기준: d.선정기준 ?? null,
    지원내용: d.지원내용 ?? null,
    신청기한유형: d.신청기한유형 ?? null,
    신청기한: d.신청기한 ?? null,
    신청방법: d.신청방법 ?? null,
    구비서류: d.구비서류 ?? null,
    접수기관: d.접수기관 ?? null,
    문의처: d.문의처 ?? d.전화문의 ?? null,
    온라인신청사이트URL: d.온라인신청사이트URL ?? null,
    상세조회URL: d.상세조회URL ?? null,
    법령: d.법령 ?? null,
    자치법규: d.자치법규 ?? null,
    수정일시: d.수정일시 ?? null,
    조건_연령: [num(conditions?.[AGE_FROM_CODE]), num(conditions?.[AGE_TO_CODE])],
  };
  return { ...record, source_hash: sourceHash(record) };
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

async function main() {
  const list = await fetchServiceList();
  const candidates = list.filter(isYouthCandidate);
  console.log(`전체 ${list.length}건 중 후보 ${candidates.length}건`);
  if (candidates.length > MAX_CANDIDATES) {
    console.error(`후보가 ${MAX_CANDIDATES}건을 넘어 멈춥니다. 조건을 확인한 뒤 다시 실행하세요.`);
    process.exit(2);
  }

  let done = 0;
  const fetched = await mapLimit(candidates, CONCURRENCY, async (service) => {
    const detail = await fetchDetail(service.서비스ID);
    await sleep(REQUEST_GAP_MS);
    const conditions = await fetchConditions(service.서비스ID);
    await sleep(REQUEST_GAP_MS);
    if (++done % PROGRESS_EVERY === 0) console.log(`상세 ${done}/${candidates.length}`);
    return toSource(service, detail, conditions);
  });

  const existing = JSON.parse(readFileSync(SOURCES_PATH, 'utf8'));
  const { sources, added, changed, kept } = mergeSources(existing, fetched);
  writeFileSync(SOURCES_PATH, serializeData(sources));
  mkdirSync('.cache/benefits', { recursive: true });
  writeFileSync(
    CANDIDATES_PATH,
    `${JSON.stringify(
      fetched.map((s) => s.service_id),
      null,
      2,
    )}\n`,
  );

  console.log(
    `추가 ${added.length} · 변경 ${changed.length} · 유지 ${kept.length} · 제외 ${list.length - candidates.length}`,
  );
  if (changed.length) console.log(`원문이 달라진 기존 ID: ${changed.join(', ')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
