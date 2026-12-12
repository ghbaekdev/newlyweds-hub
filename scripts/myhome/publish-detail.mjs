import { createHash } from 'node:crypto';

import { verifySpreadsheetRows } from './structured-evidence.mjs';

const amount = (value) => (value == null ? '—' : `${value.toLocaleString('ko-KR')}원`);
const time = (value) => value?.replace('T', ' ').replace(/:00\+09:00$/, '') ?? '';
const period = (start, end) => [time(start), time(end)].filter(Boolean).join(' ~ ');
const join = (...values) => values.filter(Boolean).join(' · ');

const households = {
  all: '공통',
  newlyweds: '신혼부부',
  engaged: '예비신혼부부',
  single_parent: '한부모가족',
  supported_single_parent: '지원대상 한부모가족',
  married_with_child: '유자녀 혼인가구',
  newborn: '신생아 가구',
  vulnerable: '주거약자',
  other: '개별 기준',
};

const sections = {
  overview: ['단지 개요', ['항목', '내용'], (row) => [row.label, row.value]],
  supply: [
    '모집 주택',
    ['주택형', '공급 대상·구분', '전용면적', '모집 호수'],
    (row) => [row.unit, row.audience, row.area ?? '—', `${row.quantity}호`],
  ],
  rentTerms: [
    '임대조건',
    ['주택형', '공급 대상', '조건', '보증금', '월세', '계약금', '잔금'],
    (row) => [
      row.unit,
      row.audience,
      row.condition,
      amount(row.depositKrw),
      amount(row.monthlyRentKrw),
      amount(row.contractKrw),
      amount(row.balanceKrw),
    ],
  ],
  rent: [
    '보증금과 월세',
    ['주택형', '조건', '보증금', '월세'],
    (row) => [row.unit, row.condition, amount(row.depositKrw), amount(row.monthlyRentKrw)],
  ],
  saleTerms: [
    '분양가와 납부 일정',
    ['주택형', '공급 대상', '분양가', '납부 일정'],
    (row) => [row.unit, row.audience, amount(row.priceKrw), row.paymentSchedule ?? '—'],
  ],
  selection: [
    '선정 기준',
    ['대상', '항목', '조건'],
    (row) => [row.audience, row.label, row.condition],
  ],
  qualification: [
    '신청 자격',
    ['대상', '조건'],
    (row) => [households[row.householdType], row.condition],
  ],
  eligibility: ['신청 요건', ['조건'], (row) => [row.condition]],
  incomeLimits: [
    '소득 기준',
    ['대상', '가구원 수', '적용 조건', '월평균소득 한도'],
    (row) => [
      households[row.householdType],
      `${row.householdSize}인`,
      join(
        row.employment === 'dual_income'
          ? '맞벌이'
          : row.employment === 'single_or_default'
            ? '일반'
            : '',
        row.eligibleChildren == null ? '' : `자녀 ${row.eligibleChildren}명`,
        row.qualifier,
      ) || '—',
      join(
        row.limitKrw == null ? '' : amount(row.limitKrw),
        row.limitPercent == null ? '' : `${row.limitPercent}%`,
      ),
    ],
  ],
  assetLimits: [
    '자산 기준',
    ['대상', '적용 조건', '총자산 한도', '자동차가액 한도'],
    (row) => [
      households[row.householdType],
      join(row.eligibleChildren == null ? '' : `자녀 ${row.eligibleChildren}명`, row.qualifier) ||
        '—',
      amount(row.totalAssetKrw),
      amount(row.vehicleKrw),
    ],
  ],
  stages: [
    '모집 일정',
    ['단계', '일시', '접수처·방법'],
    (row) => [
      row.label,
      join(period(row.startsAt, row.endsAt), row.relativeRule),
      row.channel ?? '—',
    ],
  ],
  schedule: [
    '청약 접수 일정',
    ['접수 방법', '일시'],
    (row) => [row.label, period(row.opensAt, row.closesAt)],
  ],
  documents: [
    '신청 서류',
    ['대상', '서류', '제출 조건'],
    (row) => [row.audience, row.label, row.condition ?? '—'],
  ],
  instructions: [
    '신청 방법과 유의사항',
    ['대상', '항목', '내용'],
    (row) => [row.audience, row.label, row.instruction],
  ],
};

export function rowIdentity(field, item) {
  if (field === 'overview') return [item.label, item.value];
  if (field === 'supply') return [item.unit, item.audience];
  if (field === 'rentTerms') return [item.unit, item.audience, item.condition];
  if (field === 'saleTerms') return [item.unit, item.audience];
  if (field === 'selection') return [item.audience, item.label, item.condition];
  if (field === 'documents') return [item.audience, item.label, item.condition];
  if (field === 'instructions') return [item.category, item.audience, item.label];
  if (field === 'rent') return [item.unit, item.condition];
  if (field === 'schedule') return [item.label];
  if (field === 'qualification') return [item.householdType, item.category, item.condition];
  if (field === 'incomeLimits')
    return [
      item.householdType,
      item.employment,
      item.householdSize,
      item.eligibleChildren,
      item.limitPercent,
      item.qualifier,
    ];
  if (field === 'assetLimits') return [item.householdType, item.eligibleChildren, item.qualifier];
  if (field === 'stages') return [item.stage, item.label, item.channel];
  return [item.condition];
}

function comparisonValues(field, row, scope) {
  if (!scope) return [];
  const identity = JSON.stringify([field, scope.key, rowIdentity(field, row)]);
  const entries =
    field === 'rentTerms'
      ? [
          ['보증금', row.depositKrw],
          ['월세', row.monthlyRentKrw],
          ['계약금', row.contractKrw],
          ['잔금', row.balanceKrw],
        ].flatMap(([label, value]) => (Number.isSafeInteger(value) ? [[label, amount(value)]] : []))
      : [
          ['접수 시작', field === 'schedule' ? row.opensAt : row.startsAt],
          ['접수 마감', field === 'schedule' ? row.closesAt : row.endsAt],
        ].flatMap(([label, value]) => (value ? [[label, time(value)]] : []));
  return entries.map(([label, value]) => ({
    appliesTo: scope.appliesTo,
    scope: identity,
    label,
    value,
  }));
}

export function toPublishedDetail(approved) {
  const { pdfHash, pdfUrl, fields, reviews } = approved;
  const annexes = (approved.sources ?? []).slice(1).map(({ pdfUrl, pdfHash, format }) => ({
    pdfUrl,
    pdfHash,
    ...(format && { format }),
  }));
  const urls = new Set([pdfUrl, ...annexes.map((annex) => annex.pdfUrl)]);
  const published = Object.fromEntries(
    Object.entries(sections).flatMap(([key, [title, headers, format]]) => {
      if (!Object.hasOwn(reviews, key) || !fields[key]?.length) return [];
      const rows = fields[key].map((row, index) => {
        const location = approved.sourceLocations
          ? approved.sourceLocations[row.page]
          : { url: pdfUrl, page: row.page };
        if (!location || !urls.has(location.url))
          throw new Error(`${key} 항목의 승인된 원문 위치를 찾을 수 없어요.`);
        const source = new URL(location.url);
        if (source.protocol !== 'https:' || source.username || source.password)
          throw new Error(`${key} 항목의 원문 주소를 확인해 주세요.`);
        if (location.page) source.hash = `page=${location.page}`;
        const comparisons =
          key !== 'stages' || row.stage === 'application'
            ? comparisonValues(key, row, reviews[key].comparisonScopes?.[index])
            : [];
        const correction = reviews[key].routeCorrections?.[index];
        return {
          ...(correction && {
            routeCorrection: { from: correction.from, to: { ...correction.to, version: pdfHash } },
          }),
          ...(comparisons.length && { comparisons }),
          ...(row.routeIds && {
            id: createHash('sha256')
              .update(JSON.stringify([rowIdentity(key, row), [...row.routeIds].sort()]))
              .digest('hex'),
          }),
          cells: format(row),
          source: {
            href: source.href,
            label:
              location.locator ??
              row.sourceLabel ??
              (row.structuredEvidence
                ? `원문 ${location.page}쪽 · ${row.limitPercent}% 행 · ${row.householdSize}인 가구 열`
                : `원문 ${location.page}쪽`),
            ...(row.structuredEvidence && { table: row.structuredEvidence }),
          },
          ...(row.footnotes?.length && {
            footnotes: row.footnotes.map((note) => ({
              ...note,
              locator: location.page && note.bbox ? `원문 ${location.page}쪽` : note.locator,
            })),
          }),
          ...((row.stage === 'application' || key === 'schedule') && { application: true }),
        };
      });
      return [[key, { title, headers, rows, ...(reviews[key].partial && { partial: true }) }]];
    }),
  );
  return { pdfHash, pdfUrl, annexes, sections: published };
}

export function publicationVersion({
  pdfHash,
  annexes = [],
  documentRevision = null,
  pdfAnnexPending,
}) {
  return {
    pdf: pdfHash,
    annexes: [...new Set(annexes.map(({ pdfHash: hash }) => hash))].sort(),
    revision: documentRevision,
    ...(pdfAnnexPending && { annexPending: true }),
  };
}

export function verifiedSpreadsheetSection(sheet, parsed, expectedHouseholds) {
  const result = verifySpreadsheetRows(parsed, sheet.pdfHash);
  const source = new URL(sheet.pdfUrl);
  if (
    source.protocol !== 'https:' ||
    source.username ||
    source.password ||
    (expectedHouseholds != null && expectedHouseholds !== result.households)
  ) {
    return {
      ...result,
      withheld: result.withheld + result.accepted.length,
      held: [
        ...result.held,
        ...result.accepted.map(({ location }) => ({ ...location, code: 'supply_count_mismatch' })),
      ],
    };
  }
  const rows = result.accepted.map(({ unit, rent, evidence, footnotes }) => ({
    cells: [
      join(unit.group, unit.address, unit.building, unit.unit),
      join(rent.qualifier, unit.zeroDeposit && `무보증 월세 ${unit.zeroDeposit}`),
      amount(rent.depositKrw),
      amount(rent.monthlyRentKrw),
    ],
    source: {
      href: source.href,
      label: `${unit.sheet} ${rent.data.deposit.cell}:${unit.identifiers.zeroDeposit?.data.cell ?? rent.data.monthly.cell}`,
      documentHash: sheet.pdfHash,
      table: evidence,
    },
    ...(footnotes.length && { footnotes }),
  }));
  return {
    withheld: result.withheld,
    households: result.households,
    held: result.held,
    ...(rows.length && {
      section: {
        title: '별첨의 주택별 임대조건',
        headers: ['공급 주택', '적용 대상·조건', '보증금', '월세'],
        partial: true,
        rows,
      },
    }),
  };
}

export function automaticRentSection(sheet, parsed, { allScopes = false } = {}) {
  if (parsed.hasFootnotes !== false) return undefined;
  const source = new URL(sheet.pdfUrl);
  if (source.protocol !== 'https:' || source.username || source.password) return undefined;
  const confirmed = new Map();
  const conflicts = new Set();
  for (const unit of parsed.housingUnits ?? []) {
    if (
      !unit.group ||
      !unit.address ||
      !unit.unit ||
      !unit.sheet ||
      !Number.isSafeInteger(unit.row)
    )
      continue;
    const label = [unit.group, unit.address, unit.building, unit.unit].filter(Boolean).join(' · ');
    for (const {
      qualifier,
      depositKrw,
      monthlyRentKrw,
      explicitWon,
      explicitScope,
    } of unit.rents) {
      if (
        !explicitWon ||
        !explicitScope ||
        !(allScopes
          ? Boolean(qualifier)
          : /^(?:신혼부부(?:[·ㆍ・/]한부모가족)?|한부모가족|예비신혼부부)\s*[·ㆍ・]?\s*기본\s*임대조건$/u.test(
              qualifier ?? '',
            )) ||
        ![depositKrw, monthlyRentKrw].every((value) => Number.isSafeInteger(value) && value >= 0)
      )
        continue;
      const key = JSON.stringify([label, qualifier]);
      const cells = [label, qualifier, amount(depositKrw), amount(monthlyRentKrw)];
      if (
        confirmed.has(key) &&
        (allScopes || JSON.stringify(confirmed.get(key).cells) !== JSON.stringify(cells))
      ) {
        conflicts.add(key);
      }
      confirmed.set(key, {
        cells,
        source: {
          href: source.href,
          label: `${unit.sheet} (행 ${unit.row})`,
          documentHash: sheet.pdfHash,
        },
      });
    }
  }
  const rows = [...confirmed].filter(([key]) => !conflicts.has(key)).map(([, row]) => row);
  return rows.length
    ? {
        title: allScopes ? '별첨의 주택별 임대조건' : '별첨의 기본 임대조건',
        headers: ['공급 주택', '적용 대상·조건', '보증금', '월세'],
        partial: true,
        rows,
      }
    : undefined;
}

export function mergePublishedDetail(previous, detail, unresolvedFields) {
  const sameVersion =
    previous?.pdfUrl === detail.pdfUrl &&
    previous.pdfHash === detail.pdfHash &&
    JSON.stringify(previous.annexes) === JSON.stringify(detail.annexes);
  const retained = sameVersion
    ? Object.fromEntries(
        Object.entries(previous.sections).filter(([key]) => !unresolvedFields.includes(key)),
      )
    : {};
  return { ...detail, sections: { ...retained, ...detail.sections } };
}
