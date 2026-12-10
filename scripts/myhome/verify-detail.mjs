import { rowIdentity } from './publish-detail.mjs';
import { verifyIncomeTables } from './structured-evidence.mjs';

export { verifyIncomeTables, verifySpreadsheetRows } from './structured-evidence.mjs';

const normalize = (text) => text.normalize('NFKC').replace(/\s+/gu, ' ').trim();
const compact = (text) => normalize(text).replaceAll(' ', '');
const targets = {
  all: /공통|모든\s*신청자/u,
  newlyweds: /신혼부부/u,
  engaged: /예비신혼부부/u,
  single_parent: /한부모가족/u,
  supported_single_parent: /지원대상\s*한부모가족/u,
  married_with_child: /유자녀\s*혼인가구/u,
  newborn: /신생아\s*가구/u,
  vulnerable: /주거약자/u,
};

function includes(line, ...values) {
  return values.every((value) => value && compact(line).includes(compact(value)));
}

function optionalText(line, value) {
  return value == null || includes(line, value);
}

function labelledAmount(line, label, value) {
  if (value == null) return true;
  const matches = [
    ...line.matchAll(
      new RegExp(`(?:${label})\\s*[:：]?\\s*([\\d,]+(?:\\.\\d+)?)\\s*(억원|만원|천원|원)`, 'gu'),
    ),
  ];
  const units = { 원: 1, 천원: 1000, 만원: 10000, 억원: 100000000 };
  return (
    matches.length === 1 &&
    Number(matches[0][1].replaceAll(',', '')) * units[matches[0][2]] === value
  );
}

function scopeMatches(row, line) {
  const bounded = (value, unit) =>
    value == null || new RegExp(`(?:^|[^0-9])${value}\\s*${unit}`, 'u').test(line);
  const audiences = Object.entries(targets).filter(([, pattern]) => pattern.test(line));
  const specific = audiences.filter(
    ([key]) =>
      !(key === 'newlyweds' && /예비신혼부부/u.test(line)) &&
      !(key === 'single_parent' && /지원대상\s*한부모가족/u.test(line)),
  );
  const sizes = [...line.matchAll(/(\d+)\s*인(?:\s*가구)?/gu)].map(([, size]) => Number(size));
  const dual = /맞벌이/u.test(line);
  const otherTargets = [
    ...new Set(
      [...line.matchAll(/일반\s*공급|우선\s*공급|특별\s*공급|청년|대학생|고령자/gu)].map(
        ([target]) => compact(target),
      ),
    ),
  ];
  const matched =
    row.householdType === 'other'
      ? specific.length === 0 &&
        otherTargets.length === 1 &&
        includes(row.condition ?? row.qualifier ?? '', otherTargets[0])
      : specific.length === 1 && specific[0][0] === row.householdType;
  return (
    matched &&
    (row.householdSize == null || (sizes.length === 1 && sizes[0] === row.householdSize)) &&
    bounded(row.eligibleChildren, '명') &&
    bounded(row.limitPercent, '%') &&
    optionalText(line, row.qualifier) &&
    (row.employment == null ||
      (row.employment === 'dual_income' && dual) ||
      (row.employment === 'all' && !dual) ||
      (row.employment === 'single_or_default' && /외벌이/u.test(line) && !dual))
  );
}

function datesMatch(row, line) {
  if (!row.channel || !includes(line, row.label, row.channel) || row.relativeRule) return false;
  const source = [
    ...line.matchAll(
      /(20\d{2})\s*[.년/-]\s*(\d{1,2})\s*[.월/-]\s*(\d{1,2})(?!\d)(?:\s*(?:일|\([월화수목금토일]\)|\.)?\s+(\d{1,2}:\d{2}))?/gu,
    ),
  ].map(
    ([, year, month, day, time]) =>
      `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}${time ? `T${time.padStart(5, '0')}:00+09:00` : ''}`,
  );
  const claimed = [row.startsAt, row.endsAt].filter(Boolean);
  return (
    claimed.length === 2 &&
    source.length === 2 &&
    source.every((value, index) => value === claimed[index])
  );
}

const checks = {
  overview: (row, line) => includes(line, row.label, row.value),
  supply: (row, line) => {
    const counts = [...line.matchAll(/(?<![\d,])([\d,]+)\s*(?:호|세대)(?![\p{L}\d])/gu)];
    return (
      includes(line, row.unit, row.audience) &&
      optionalText(line, row.area) &&
      counts.length === 1 &&
      Number(counts[0][1].replaceAll(',', '')) === row.quantity
    );
  },
  rentTerms: (row, line) =>
    includes(line, row.unit, row.audience, row.condition) &&
    labelledAmount(line, '보증금', row.depositKrw) &&
    labelledAmount(line, '월임대료|월세', row.monthlyRentKrw) &&
    labelledAmount(line, '계약금', row.contractKrw) &&
    labelledAmount(line, '잔금', row.balanceKrw),
  saleTerms: (row, line) =>
    includes(line, row.unit, row.audience) &&
    labelledAmount(line, '분양가|공급금액', row.priceKrw) &&
    optionalText(line, row.paymentSchedule),
  qualification: (row, line) => scopeMatches(row, line) && includes(line, row.condition),
  incomeLimits: (row, line) =>
    scopeMatches(row, line) && labelledAmount(line, '월평균소득|소득한도', row.limitKrw),
  assetLimits: (row, line) =>
    scopeMatches(row, line) &&
    labelledAmount(line, '총자산(?:가액)?', row.totalAssetKrw) &&
    labelledAmount(line, '자동차(?:가액)?', row.vehicleKrw),
  stages: datesMatch,
  selection: (row, line) => includes(line, row.audience, row.label, row.condition),
  documents: (row, line) =>
    includes(line, row.audience, row.label) && optionalText(line, row.condition),
  instructions: (row, line) => includes(line, row.audience, row.label, row.instruction),
};

function identity(field, row) {
  return JSON.stringify(
    rowIdentity(field, row).map((value) => (typeof value === 'string' ? compact(value) : value)),
  );
}

export function verifyDetailRows(field, rows, pages) {
  const confirmed = new Map();
  const conflicts = new Set();
  const sourceLines = pages
    .filter(({ format }) => format !== 'xlsx')
    .flatMap(({ number, text }) =>
      text
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => ({ number, line: normalize(line) })),
    );

  const structured = field === 'incomeLimits' ? verifyIncomeTables(pages).accepted : [];
  for (const claim of rows) {
    let row = claim;
    const candidate = structured.find(
      (entry) =>
        entry.page === row.page &&
        [
          entry.structuredEvidence.value.text,
          `${entry.limitPercent}% ${entry.structuredEvidence.value.text}`,
        ].some((text) => compact(text) === compact(row.evidence ?? '')),
    );
    if (candidate) {
      const fields = ['householdType', 'employment', 'householdSize', 'limitPercent', 'limitKrw'];
      if (
        fields.some((key) => row[key] !== candidate[key]) ||
        row.eligibleChildren != null ||
        (row.qualifier && compact(row.qualifier) !== compact(candidate.qualifier))
      )
        continue;
      row = { ...candidate, evidence: row.evidence };
    }
    const evidence = normalize(row.evidence);
    const matching = sourceLines.filter(({ line }) => line === evidence);
    if (
      !candidate &&
      (evidence.length < 6 ||
        matching.length !== 1 ||
        matching[0].number !== row.page ||
        !checks[field]?.(row, evidence))
    )
      continue;

    const key = identity(field, row);
    const previous = confirmed.get(key);
    const values = (item) =>
      Object.fromEntries(
        Object.entries(item).filter(([key]) => !['page', 'evidence', 'routeIds'].includes(key)),
      );
    if (previous && JSON.stringify(values(previous)) !== JSON.stringify(values(row))) {
      conflicts.add(key);
    }
    confirmed.set(key, row);
  }
  const accepted = [...confirmed].filter(([key]) => !conflicts.has(key)).map(([, row]) => row);
  return { accepted, withheld: rows.length - accepted.length };
}
