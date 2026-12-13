// 정규화한 혜택 행 검증. 열거값은 entities/benefits/model/types.ts와 같게 유지한다.
const RELEVANCE = ['core', 'includes', 'incidental'];
const LEVEL = ['national', 'sido', 'sigungu', 'other'];
const CATEGORY = [
  'housing_loan',
  'housing_rent',
  'housing_purchase',
  'housing_supply',
  'marriage_grant',
  'wedding',
  'health_checkup',
  'fertility',
  'childbirth_parenting',
  'tax',
  'living_cost',
  'asset_building',
  'employment',
  'other',
];
const BENEFIT_TYPE = [
  'cash',
  'loan',
  'in_kind',
  'service',
  'voucher',
  'discount',
  'housing',
  'other',
];
const EMPLOYMENT = ['employed', 'job_seeking', 'student', 'founder', 'other'];
const REQUIRED_KEYS = [
  'service_id',
  'source_hash',
  'name',
  'level',
  'category',
  'benefit_type',
  'eligibility',
  'application',
  'review',
];

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isBoolOrNull = (v) => v === null || typeof v === 'boolean';

function checkYouth(youth) {
  if (!isObject(youth)) return ['eligibility.youth는 객체여야 합니다'];
  const errors = [];
  if ('independent_required' in youth && !isBoolOrNull(youth.independent_required)) {
    errors.push('eligibility.youth.independent_required는 boolean 또는 null이어야 합니다');
  }
  if ('sme_required' in youth && !isBoolOrNull(youth.sme_required)) {
    errors.push('eligibility.youth.sme_required는 boolean 또는 null이어야 합니다');
  }
  const pct = youth.parent_income_max_median_pct;
  if (pct !== undefined && pct !== null && !(typeof pct === 'number' && pct > 0)) {
    errors.push('eligibility.youth.parent_income_max_median_pct는 양수 또는 null이어야 합니다');
  }
  const emp = youth.employment;
  if (
    emp !== undefined &&
    emp !== null &&
    !(Array.isArray(emp) && emp.every((e) => EMPLOYMENT.includes(e)))
  ) {
    errors.push(
      `eligibility.youth.employment는 ${EMPLOYMENT.join('/')} 배열 또는 null이어야 합니다`,
    );
  }
  return errors;
}

export function validateNormalized(rows) {
  const errors = [];
  const seen = new Set();
  rows.forEach((row, i) => {
    if (!isObject(row)) {
      errors.push(`#${i}: 행이 객체가 아닙니다`);
      return;
    }
    const id = row.service_id ?? `#${i}`;
    const err = (msg) => errors.push(`${id}: ${msg}`);

    for (const k of REQUIRED_KEYS)
      if (row[k] === undefined || row[k] === null) err(`필수 키 ${k} 없음`);
    if (row.service_id !== undefined) {
      if (seen.has(row.service_id)) err('service_id 중복');
      seen.add(row.service_id);
    }
    for (const k of ['relevance', 'youth_relevance']) {
      const v = row[k];
      if (v !== undefined && v !== null && !RELEVANCE.includes(v))
        err(`${k} 값이 올바르지 않음: ${v}`);
    }
    if (row.relevance == null && row.youth_relevance == null)
      err('relevance와 youth_relevance가 모두 없음');
    if (row.level != null && !LEVEL.includes(row.level))
      err(`level 값이 올바르지 않음: ${row.level}`);
    if (row.category != null && !CATEGORY.includes(row.category))
      err(`category 값이 올바르지 않음: ${row.category}`);
    if (row.benefit_type != null && !BENEFIT_TYPE.includes(row.benefit_type)) {
      err(`benefit_type 값이 올바르지 않음: ${row.benefit_type}`);
    }
    if (isObject(row.eligibility) && row.eligibility.youth !== undefined) {
      for (const e of checkYouth(row.eligibility.youth)) err(e);
    }
  });
  return errors;
}
