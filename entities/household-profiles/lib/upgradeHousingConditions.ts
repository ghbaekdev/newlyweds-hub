const removed = [
  'singleParent',
  'supportedSingleParent',
  'accessibleHousingEligible',
  'benefitRecipient',
  'nearPovertyEligible',
];

/** 이전 화면에서 저장한 조건을 지금 구조로 읽는다. 20261213000200_drop_person_conditions.sql과 규칙이 같다. */
export function upgradeHousingConditions(value: Record<string, unknown>) {
  const { benefitRecipient, nearPovertyEligible, supportedSingleParent } = value;
  const upgraded = Object.fromEntries(
    Object.entries(value).filter(([key]) => !removed.includes(key)),
  );
  if (!Object.hasOwn(value, 'lowIncomeEligible')) {
    if ([benefitRecipient, nearPovertyEligible, supportedSingleParent].includes(true))
      upgraded.lowIncomeEligible = true;
    else if (benefitRecipient === false && nearPovertyEligible === false)
      upgraded.lowIncomeEligible = false;
    else if (benefitRecipient !== undefined || nearPovertyEligible !== undefined)
      upgraded.lowIncomeEligible = null;
  }
  if (Array.isArray(value.children)) {
    upgraded.children = value.children.map((child) => {
      if (!child || typeof child !== 'object') return child;
      return Object.fromEntries(Object.entries(child).filter(([key]) => key !== 'adoptedOn'));
    });
  }
  return upgraded;
}
