// 시험용(버려도 되는) 스크립트. Muse가 공고를 통째로 읽어 만든 결과 JSON을 받아 검사하고 미리보기를 만든다.
//   node scripts/housing-spike/spike.mjs queue            대기 공고와 원문 파일 경로 출력
//   node scripts/housing-spike/spike.mjs prompt <slug>    Muse 채팅에 붙여넣을 지시문 출력
//   node scripts/housing-spike/spike.mjs submit <slug>    결과 검사 + 미리보기 HTML 생성
//   node scripts/housing-spike/spike.mjs report           제출 현황 요약
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const cache = path.join(root, '.cache/myhome');
const out = path.join(root, '.cache/housing-spike');
const SAMPLE = ['gh-apply-01-864', 'lh-2015122300021156', 'sh-310650'];

export const SECTION_IDS = [
  'overview', // 단지·사업 개요
  'units', // 주택 정보 (주택형·면적·모집 호수)
  'costs', // 임대조건 또는 분양가
  'eligibility', // 신청 자격
  'incomeAssets', // 소득·자산 기준표
  'selection', // 선정 순위·배점
  'pitfalls', // 놓치면 탈락하는 것
  'schedule', // 모집 일정
  'howToApply', // 신청 방법
  'documents', // 제출 서류
  'moveIn', // 계약·입주 안내
  'residencePeriod', // 거주 기간·갱신
  'notes', // 기타 유의사항
  'contact', // 문의처
];
const REQUIRED_SECTIONS = ['overview', 'eligibility', 'schedule', 'howToApply', 'contact'];
const TENURES = ['월세', '전세', '분양'];
const TARGETS = [
  '일반',
  '청년',
  '대학생',
  '신혼부부',
  '신생아가구',
  '예비신혼부부',
  '한부모가족',
  '다자녀',
  '고령자',
  '장애인',
  '수급자·차상위',
  '자립준비청년',
  '기타',
];
const METHODS = ['온라인', '방문', '우편'];

const json = async (file) => JSON.parse(await readFile(file, 'utf8'));
const documentDir = (hash) => path.join(cache, 'pdfs', hash);

async function loadNotice(slug) {
  const { notices } = await json(path.join(cache, 'catalog.json'));
  const notice = notices.find((item) => item.slug === slug);
  if (!notice) throw new Error(`카탈로그에 ${slug} 공고가 없어요.`);
  const documents = await Promise.all(
    [
      { title: notice.title, pdfUrl: notice.pdfUrl, pdfHash: notice.pdfHash, main: true },
      ...(notice.pdfAnnexes ?? []),
    ].map(async ({ title, pdfUrl, pdfHash, format = 'pdf', main = false }) => {
      const dir = documentDir(pdfHash);
      const file = path.join(dir, `original.${format}`);
      const extracted = path.join(dir, 'extracted.json');
      return {
        title,
        main,
        format,
        url: pdfUrl,
        documentHash: pdfHash,
        file: existsSync(file) ? file : null,
        pageCount: format === 'pdf' && existsSync(extracted) ? (await json(extracted)).pageCount : null,
      };
    }),
  );
  return {
    slug,
    title: notice.title,
    supplier: notice.supplier,
    kind: notice.kind,
    supplyType: notice.supplyType,
    announceDate: notice.announceDate,
    officialUrl: notice.officialUrl,
    documents,
    resultFile: path.join(out, 'results', `${slug}.json`),
  };
}

// ---- 검사 ----------------------------------------------------------------

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isWon = (value) => Number.isInteger(value) && value >= 0 && value <= 5_000_000_000;
const isDate = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value) &&
  !Number.isNaN(Date.parse(value));

export function checkResult(result, notice) {
  const errors = [];
  const warnings = [];
  const fail = (where, message) => errors.push(`${where}: ${message}`);
  const warn = (where, message) => warnings.push(`${where}: ${message}`);
  if (!isRecord(result)) return { errors: ['결과가 JSON 객체가 아니에요.'], warnings };

  const main = notice.documents.find((document) => document.main);
  const pagesByHash = Object.fromEntries(
    notice.documents.map((document) => [document.documentHash, document.pageCount]),
  );
  const checkSource = (where, source) => {
    if (!isRecord(source)) return fail(where, 'source가 없어요.');
    if (!(source.documentHash in pagesByHash)) return fail(where, '모르는 documentHash예요.');
    const pageCount = pagesByHash[source.documentHash];
    if (pageCount === null) {
      if (!isText(source.sheet)) fail(where, '엑셀 근거에는 sheet가 필요해요.');
    } else if (!Number.isInteger(source.page) || source.page < 1 || source.page > pageCount) {
      fail(where, `page ${source.page}가 문서 범위(1~${pageCount}) 밖이에요.`);
    }
  };

  if (result.slug !== notice.slug) fail('slug', `${notice.slug}여야 해요.`);
  if (result.documentHash !== main.documentHash) fail('documentHash', '본문 해시와 달라요.');
  for (const key of ['startedAt', 'finishedAt'])
    if (Number.isNaN(Date.parse(result[key]))) fail(key, 'ISO 시각이 아니에요.');

  if (!Array.isArray(result.summary) || result.summary.length < 2 || result.summary.length > 4)
    fail('summary', '2~4개의 문장이어야 해요.');
  else if (!result.summary.every(isText)) fail('summary', '빈 문장이 있어요.');

  // sections
  const sections = Array.isArray(result.sections) ? result.sections : [];
  if (!sections.length) fail('sections', '섹션이 없어요.');
  const ids = sections.map((section) => section?.id);
  for (const id of REQUIRED_SECTIONS) if (!ids.includes(id)) fail('sections', `${id} 섹션이 없어요.`);
  if (new Set(ids).size !== ids.length) fail('sections', '같은 id가 두 번 나와요.');
  const order = ids.map((id) => SECTION_IDS.indexOf(id));
  if (order.some((index, i) => i && index < order[i - 1])) fail('sections', '정해진 순서가 아니에요.');
  sections.forEach((section, i) => {
    const where = `sections[${i}:${section?.id}]`;
    if (!SECTION_IDS.includes(section?.id)) return fail(where, '모르는 id예요.');
    if (!isText(section.title)) fail(where, 'title이 없어요.');
    checkSource(where, section.source);
    if (!Array.isArray(section.blocks) || !section.blocks.length) return fail(where, 'blocks가 없어요.');
    section.blocks.forEach((block, j) => {
      const at = `${where}.blocks[${j}]`;
      if (block?.source) checkSource(at, block.source);
      if (block?.type === 'text') {
        if (!isText(block.text)) fail(at, 'text가 없어요.');
      } else if (block?.type === 'list') {
        if (!Array.isArray(block.items) || !block.items.length || !block.items.every(isText))
          fail(at, 'items가 비었어요.');
      } else if (block?.type === 'table') {
        if (!Array.isArray(block.headers) || !block.headers.every(isText))
          return fail(at, 'headers가 없어요.');
        if (!Array.isArray(block.rows) || !block.rows.length) return fail(at, 'rows가 없어요.');
        block.rows.forEach((row, k) => {
          if (!Array.isArray(row) || row.length !== block.headers.length)
            fail(`${at}.rows[${k}]`, `칸 수가 headers(${block.headers.length})와 달라요.`);
          else if (!row.every((cell) => typeof cell === 'string'))
            fail(`${at}.rows[${k}]`, '칸은 문자열이어야 해요.');
        });
      } else if (block?.type === 'steps') {
        if (!Array.isArray(block.items) || !block.items.length) return fail(at, 'items가 비었어요.');
        block.items.forEach((step, k) => {
          if (!isText(step?.label) || !isText(step?.when))
            fail(`${at}.items[${k}]`, 'label과 when이 필요해요.');
        });
      } else fail(at, `모르는 type(${block?.type})이에요.`);
    });
  });

  // facts
  const facts = result.facts;
  if (!isRecord(facts)) fail('facts', '없어요.');
  else {
    if (!TENURES.includes(facts.tenure)) fail('facts.tenure', `${TENURES.join('/')} 중 하나여야 해요.`);
    if (!Array.isArray(facts.regions) || !facts.regions.length) fail('facts.regions', '비었어요.');
    else
      facts.regions.forEach((region, i) => {
        if (!/^(서울특별시|경기도|인천광역시)$/.test(region?.sido ?? ''))
          warn(`facts.regions[${i}]`, `시·도 표기를 확인하세요(${region?.sido}).`);
        if (region?.sigungu !== null && !isText(region?.sigungu))
          fail(`facts.regions[${i}]`, 'sigungu는 문자열 또는 null이에요.');
      });
    if (!Array.isArray(facts.targetGroups) || !facts.targetGroups.length)
      fail('facts.targetGroups', '비었어요.');
    else
      for (const target of facts.targetGroups)
        if (!TARGETS.includes(target)) fail('facts.targetGroups', `모르는 값(${target})이에요.`);

    const application = facts.application;
    if (!isRecord(application)) fail('facts.application', '없어요.');
    else {
      for (const key of ['opensAt', 'closesAt'])
        if (application[key] !== null && !isDate(application[key]))
          fail(`facts.application.${key}`, 'YYYY-MM-DD 또는 YYYY-MM-DDTHH:mm, 모르면 null이에요.');
      if (application.opensAt && application.closesAt) {
        if (application.opensAt > application.closesAt)
          fail('facts.application', '시작이 마감보다 늦어요.');
        const days = (Date.parse(application.closesAt) - Date.parse(application.opensAt)) / 86_400_000;
        if (days > 120) warn('facts.application', `접수 기간이 ${Math.round(days)}일이에요.`);
        const sinceNotice =
          (Date.parse(application.opensAt) - Date.parse(notice.announceDate)) / 86_400_000;
        if (notice.announceDate && (sinceNotice < -1 || sinceNotice > 365))
          warn('facts.application', `공고일(${notice.announceDate})과 접수 시작이 어긋나 보여요.`);
      }
      if (!Array.isArray(application.methods) || application.methods.some((m) => !METHODS.includes(m)))
        fail('facts.application.methods', `${METHODS.join('/')}만 쓸 수 있어요.`);
    }

    if (facts.recruitUnits !== null && !(Number.isInteger(facts.recruitUnits) && facts.recruitUnits > 0))
      fail('facts.recruitUnits', '양의 정수 또는 null이에요.');
    if (![true, false, null].includes(facts.homelessRequired))
      fail('facts.homelessRequired', 'true/false/null이에요.');
    const account = facts.subscriptionAccount;
    if (!isRecord(account) || ![true, false, null].includes(account.required))
      fail('facts.subscriptionAccount', 'required가 필요해요.');
    else if (account.minPayments !== null && !Number.isInteger(account.minPayments))
      fail('facts.subscriptionAccount.minPayments', '정수 또는 null이에요.');

    if (!Array.isArray(facts.income)) fail('facts.income', '배열이어야 해요(없으면 []).');
    else
      facts.income.forEach((row, i) => {
        const where = `facts.income[${i}]`;
        if (!isText(row?.label)) fail(where, 'label이 없어요.');
        if (!(typeof row?.percent === 'number' && row.percent > 0 && row.percent <= 300))
          fail(where, 'percent는 0~300 사이 숫자예요.');
        if (!['도시근로자 월평균소득', '기준 중위소득'].includes(row?.basis))
          fail(where, 'basis를 확인하세요.');
        checkSource(where, row?.source);
        const limits = row?.monthlyLimitKrwByHouseholdSize;
        if (limits === null) return;
        if (!isRecord(limits)) return fail(where, 'monthlyLimitKrwByHouseholdSize는 객체 또는 null이에요.');
        const sizes = Object.keys(limits).sort((a, b) => a - b);
        sizes.forEach((size, k) => {
          const value = limits[size];
          if (!/^[1-9]$/.test(size)) fail(where, `가구원 수 키(${size})가 이상해요.`);
          if (!(Number.isInteger(value) && value >= 500_000 && value <= 40_000_000))
            fail(where, `${size}인 금액(${value})이 월 소득 범위를 벗어나요.`);
          if (k && value < limits[sizes[k - 1]]) fail(where, `${size}인 금액이 더 작은 가구보다 적어요.`);
        });
      });

    if (!Array.isArray(facts.assets)) fail('facts.assets', '배열이어야 해요(없으면 []).');
    else
      facts.assets.forEach((row, i) => {
        const where = `facts.assets[${i}]`;
        if (!isText(row?.label)) fail(where, 'label이 없어요.');
        for (const key of ['totalAssetsKrw', 'carKrw'])
          if (row?.[key] !== null && !isWon(row?.[key])) fail(`${where}.${key}`, '원 단위 정수 또는 null이에요.');
        if (row?.totalAssetsKrw !== null && row?.totalAssetsKrw < 10_000_000)
          warn(where, '총자산 한도가 1천만원 미만이에요. 단위(만원/천원)를 확인하세요.');
        if (row?.carKrw !== null && (row?.carKrw < 5_000_000 || row?.carKrw > 100_000_000))
          warn(where, '자동차 한도가 흔한 범위를 벗어나요. 단위를 확인하세요.');
        checkSource(where, row?.source);
      });

    const costs = facts.costs;
    if (!isRecord(costs)) fail('facts.costs', '없어요.');
    else {
      for (const [low, high] of [
        ['depositMinKrw', 'depositMaxKrw'],
        ['monthlyRentMinKrw', 'monthlyRentMaxKrw'],
        ['salePriceMinKrw', 'salePriceMaxKrw'],
      ]) {
        for (const key of [low, high])
          if (costs[key] !== null && !isWon(costs[key])) fail(`facts.costs.${key}`, '원 단위 정수 또는 null이에요.');
        if (costs[low] !== null && costs[high] !== null && costs[low] > costs[high])
          fail(`facts.costs.${low}`, '최소가 최대보다 커요.');
      }
      if (costs.monthlyRentMaxKrw > 5_000_000) warn('facts.costs', '월세가 500만원을 넘어요. 단위를 확인하세요.');
      if (facts.tenure === '분양' && costs.salePriceMinKrw === null)
        warn('facts.costs', '분양인데 분양가가 비었어요.');
      if (facts.tenure !== '분양' && costs.depositMinKrw === null)
        warn('facts.costs', '임대인데 보증금이 비었어요.');
    }
    const area = facts.exclusiveAreaM2;
    if (!isRecord(area)) fail('facts.exclusiveAreaM2', '없어요.');
    else
      for (const key of ['min', 'max'])
        if (area[key] !== null && !(typeof area[key] === 'number' && area[key] > 5 && area[key] < 300))
          fail(`facts.exclusiveAreaM2.${key}`, '5~300 사이 숫자 또는 null이에요.');
    for (const key of ['ageRange', 'marriage', 'residency'])
      if (!(key in facts)) fail(`facts.${key}`, '없어요(해당 없으면 null).');
  }

  if (!Array.isArray(result.unresolved) || !result.unresolved.every(isText))
    fail('unresolved', '문자열 배열이어야 해요(없으면 []).');
  return { errors, warnings };
}

// ---- 미리보기 ------------------------------------------------------------

const escape = (value) =>
  String(value).replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);
const won = (value) => (value === null || value === undefined ? '—' : `${value.toLocaleString('ko-KR')}원`);

function renderPreview(result, notice, check) {
  const urlByHash = Object.fromEntries(notice.documents.map((d) => [d.documentHash, d]));
  const sourceLink = (source) => {
    const document = urlByHash[source?.documentHash];
    if (!document) return '';
    const label = source.page ? `원문 p.${source.page}` : `${document.title} · ${source.sheet}`;
    return `<a class="src" href="${escape(document.url)}${source.page ? `#page=${source.page}` : ''}">${escape(label)}</a>`;
  };
  const block = (item) => {
    const source = item.source ? sourceLink(item.source) : '';
    if (item.type === 'text') return `<p>${escape(item.text)} ${source}</p>`;
    if (item.type === 'list')
      return `<ul>${item.items.map((text) => `<li>${escape(text)}</li>`).join('')}</ul>${source}`;
    if (item.type === 'steps')
      return `<ol>${item.items
        .map(
          (step) =>
            `<li><b>${escape(step.label)}</b> <span class="when">${escape(step.when)}</span>${step.how ? `<br><small>${escape(step.how)}</small>` : ''}</li>`,
        )
        .join('')}</ol>${source}`;
    return `${item.caption ? `<p class="cap">${escape(item.caption)}</p>` : ''}<div class="scroll"><table><thead><tr>${item.headers
      .map((header) => `<th>${escape(header)}</th>`)
      .join('')}</tr></thead><tbody>${item.rows
      .map((row) => `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join('')}</tr>`)
      .join('')}</tbody></table></div>${source}`;
  };
  const facts = result.facts ?? {};
  const minutes = ((Date.parse(result.finishedAt) - Date.parse(result.startedAt)) / 60000).toFixed(1);
  return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(notice.title)}</title>
<style>
body{font:16px/1.6 -apple-system,"Apple SD Gothic Neo",sans-serif;max-width:860px;margin:0 auto;padding:24px;color:#191f28;background:#fff}
h1{font-size:24px;line-height:1.35}h2{font-size:19px;margin:36px 0 8px;padding-top:16px;border-top:1px solid #e5e8eb}
.meta{color:#6b7684;font-size:14px}.box{background:#f2f4f6;border-radius:12px;padding:14px 18px;margin:16px 0}
.err{background:#ffeceb}.warn{background:#fff6e0}.src{font-size:12px;color:#3182f6;margin-left:6px;white-space:nowrap}
table{border-collapse:collapse;font-size:14px;min-width:100%}th,td{border:1px solid #e5e8eb;padding:6px 10px;text-align:left;vertical-align:top}
th{background:#f9fafb;white-space:nowrap}.scroll{overflow-x:auto}.when{color:#3182f6}.cap{font-weight:600;margin-bottom:4px}
pre{white-space:pre-wrap;font-size:13px}
</style>
<p class="meta">${escape(notice.supplier)} · ${escape(notice.supplyType)} · 공고일 ${escape(notice.announceDate ?? '—')} · Muse 처리 ${minutes}분</p>
<h1>${escape(notice.title)}</h1>
<p><a href="${escape(notice.officialUrl)}">공식 공고</a> · <a href="${escape(notice.documents[0].url)}">원문 보기</a></p>
${check.errors.length ? `<div class="box err"><b>검사 실패 ${check.errors.length}건 (게시되지 않음)</b><pre>${escape(check.errors.join('\n'))}</pre></div>` : ''}
${check.warnings.length ? `<div class="box warn"><b>확인 필요 ${check.warnings.length}건</b><pre>${escape(check.warnings.join('\n'))}</pre></div>` : ''}
<div class="box"><b>핵심 요약</b><ul>${(result.summary ?? []).map((line) => `<li>${escape(line)}</li>`).join('')}</ul>
<small>공고문을 바탕으로 AI가 정리했어요. 최종 신청 조건은 공식 공고문에서 확인해 주세요.</small></div>
${(result.sections ?? [])
  .map(
    (section) =>
      `<h2>${escape(section.title ?? section.id)} ${sourceLink(section.source)}</h2>${(section.blocks ?? []).map(block).join('')}`,
  )
  .join('')}
<h2>검색용 필드 (화면에는 안 나오는 값)</h2>
<div class="scroll"><table><tbody>
<tr><th>거래 형태</th><td>${escape(facts.tenure)}</td></tr>
<tr><th>지역</th><td>${escape((facts.regions ?? []).map((r) => [r.sido, r.sigungu].filter(Boolean).join(' ')).join(', '))}</td></tr>
<tr><th>대상</th><td>${escape((facts.targetGroups ?? []).join(', '))}</td></tr>
<tr><th>접수</th><td>${escape(facts.application?.opensAt)} ~ ${escape(facts.application?.closesAt)} (${escape((facts.application?.methods ?? []).join(', '))})</td></tr>
<tr><th>모집 호수</th><td>${escape(facts.recruitUnits ?? '—')}</td></tr>
<tr><th>무주택 요건</th><td>${escape(facts.homelessRequired)}</td></tr>
<tr><th>청약통장</th><td>${escape(JSON.stringify(facts.subscriptionAccount))}</td></tr>
<tr><th>보증금</th><td>${won(facts.costs?.depositMinKrw)} ~ ${won(facts.costs?.depositMaxKrw)}</td></tr>
<tr><th>월 임대료</th><td>${won(facts.costs?.monthlyRentMinKrw)} ~ ${won(facts.costs?.monthlyRentMaxKrw)}</td></tr>
<tr><th>분양가</th><td>${won(facts.costs?.salePriceMinKrw)} ~ ${won(facts.costs?.salePriceMaxKrw)}</td></tr>
<tr><th>전용면적</th><td>${escape(facts.exclusiveAreaM2?.min ?? '—')} ~ ${escape(facts.exclusiveAreaM2?.max ?? '—')}㎡</td></tr>
<tr><th>나이</th><td>${escape(JSON.stringify(facts.ageRange))}</td></tr>
<tr><th>혼인</th><td>${escape(JSON.stringify(facts.marriage))}</td></tr>
<tr><th>거주지 요건</th><td>${escape(JSON.stringify(facts.residency))}</td></tr>
${(facts.income ?? []).map((row) => `<tr><th>소득 · ${escape(row.label)}</th><td>${escape(row.basis)} ${escape(row.percent)}% · ${escape(row.monthlyLimitKrwByHouseholdSize ? Object.entries(row.monthlyLimitKrwByHouseholdSize).map(([size, value]) => `${size}인 ${won(value)}`).join(' / ') : '금액표 없음')} ${sourceLink(row.source)}</td></tr>`).join('')}
${(facts.assets ?? []).map((row) => `<tr><th>자산 · ${escape(row.label)}</th><td>총자산 ${won(row.totalAssetsKrw)} · 자동차 ${won(row.carKrw)} ${sourceLink(row.source)}</td></tr>`).join('')}
</tbody></table></div>
${(result.unresolved ?? []).length ? `<h2>Muse가 확인하지 못한 것</h2><ul>${result.unresolved.map((line) => `<li>${escape(line)}</li>`).join('')}</ul>` : ''}
</html>`;
}

// ---- 명령 ----------------------------------------------------------------

async function submit(slug) {
  const notice = await loadNotice(slug);
  const result = await json(notice.resultFile);
  const check = checkResult(result, notice);
  await mkdir(path.join(out, 'preview'), { recursive: true });
  const preview = path.join(out, 'preview', `${slug}.html`);
  await writeFile(preview, renderPreview(result, notice, check));
  return {
    slug,
    ok: check.errors.length === 0,
    minutes: +((Date.parse(result.finishedAt) - Date.parse(result.startedAt)) / 60000).toFixed(1),
    sections: (result.sections ?? []).map((section) => section.id),
    unresolved: (result.unresolved ?? []).length,
    ...check,
    preview,
  };
}

if (import.meta.filename === process.argv[1]) {
  const [command, slug] = process.argv.slice(2);
  if (command === 'queue') {
    await mkdir(path.join(out, 'results'), { recursive: true });
    const jobs = [];
    for (const item of SAMPLE) {
      const job = await loadNotice(item);
      if (!existsSync(job.resultFile)) jobs.push(job);
    }
    console.log(JSON.stringify({ pending: jobs.length, jobs }, null, 2));
  } else if (command === 'prompt' && slug) {
    await mkdir(path.join(out, 'results'), { recursive: true });
    const { documents, ...job } = await loadNotice(slug);
    const task = await readFile(path.join(import.meta.dirname, 'MUSE_TASK.md'), 'utf8');
    console.log(
      `${task}\n## 이번 공고\n\n\`\`\`json\n${JSON.stringify(
        { ...job, documents: documents.map(({ file, ...document }) => document) },
        null,
        2,
      )}\n\`\`\`\n`,
    );
  } else if (command === 'submit' && slug) {
    const outcome = await submit(slug);
    console.log(JSON.stringify(outcome, null, 2));
    process.exitCode = outcome.ok ? 0 : 1;
  } else if (command === 'report') {
    const files = existsSync(path.join(out, 'results')) ? await readdir(path.join(out, 'results')) : [];
    const rows = [];
    for (const file of files.filter((name) => name.endsWith('.json'))) {
      const { slug: id, ok, minutes, sections, unresolved, errors, warnings } = await submit(
        file.slice(0, -5),
      );
      rows.push({ slug: id, ok, minutes, sections: sections.length, unresolved, errors: errors.length, warnings: warnings.length });
    }
    console.table(rows);
  } else {
    console.error('사용법: spike.mjs queue | prompt <slug> | submit <slug> | report');
    process.exitCode = 1;
  }
}
