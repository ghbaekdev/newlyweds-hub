#!/usr/bin/env node
// 정규화 배치를 data/benefits.normalized.json에 합친다.
//   node scripts/benefits/merge.mjs .cache/benefits/normalized/*.json
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { validateNormalized } from './validate.mjs';

const NORMALIZED_PATH = 'data/benefits.normalized.json';

/** data/*.json과 같은 형식(들여쓰기 1칸, 끝 줄바꿈 없음)으로 직렬화한다 */
export function serializeData(value) {
  return JSON.stringify(value, null, 1);
}

/** 기존 ID는 기존 항목을 그대로 두고(changed에는 해시가 달라진 ID만), 새 ID만 추가한다 */
export function mergeSources(existing, fetched) {
  const known = new Map(existing.map((s) => [s.service_id, s]));
  const added = [];
  const changed = [];
  const kept = [];
  const fresh = [];
  for (const s of fetched) {
    const old = known.get(s.service_id);
    if (!old) {
      if (!added.includes(s.service_id)) {
        added.push(s.service_id);
        fresh.push(s);
      }
      continue;
    }
    kept.push(s.service_id);
    if (old.source_hash !== s.source_hash) changed.push(s.service_id);
  }
  return { sources: [...existing, ...fresh], added, changed, kept };
}

/** 새 ID는 추가, 기존 ID는 youth_relevance와 eligibility.youth만 덮어쓴다 */
export function mergeNormalized(existing, batches) {
  const rows = existing.map((r) => ({ ...r }));
  const index = new Map(rows.map((r, i) => [r.service_id, i]));
  for (const row of batches.flat()) {
    const i = index.get(row.service_id);
    if (i === undefined) {
      index.set(row.service_id, rows.length);
      rows.push(row);
      continue;
    }
    const target = rows[i];
    if (row.youth_relevance !== undefined) target.youth_relevance = row.youth_relevance;
    if (row.eligibility?.youth !== undefined) {
      target.eligibility = { ...target.eligibility, youth: row.eligibility.youth };
    }
  }
  return rows;
}

function countBy(rows, key) {
  const out = {};
  for (const r of rows) out[r[key]] = (out[r[key]] ?? 0) + 1;
  return out;
}

function main(files) {
  if (!files.length) {
    console.error('사용법: node scripts/benefits/merge.mjs .cache/benefits/normalized/*.json');
    process.exit(1);
  }
  const batches = files.map((f) => JSON.parse(readFileSync(f, 'utf8')));
  const merged = mergeNormalized(JSON.parse(readFileSync(NORMALIZED_PATH, 'utf8')), batches);
  writeFileSync(NORMALIZED_PATH, serializeData(merged));

  const errors = validateNormalized(merged);
  if (errors.length) {
    console.error(`검증 오류 ${errors.length}건`);
    for (const e of errors) console.error(`- ${e}`);
    process.exit(1);
  }

  const youth = merged.filter((r) => r.youth_relevance);
  console.log(`합계 ${merged.length}건 (청년 ${youth.length}건)`);
  console.log('청년 관련도별:', countBy(youth, 'youth_relevance'));
  console.log('청년 카테고리별:', countBy(youth, 'category'));
  const withParent = youth.filter(
    (r) => r.eligibility?.youth?.parent_income_max_median_pct != null,
  ).length;
  console.log(`parent_income_max_median_pct 있는 건수: ${withParent}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
