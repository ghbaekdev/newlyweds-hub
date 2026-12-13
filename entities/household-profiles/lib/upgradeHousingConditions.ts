const removed = [
  'singleParent',
  'supportedSingleParent',
  'accessibleHousingEligible',
  'benefitRecipient',
  'nearPovertyEligible',
  'depositCapKrw',
  'monthlyRentCapKrw',
];

/** 이전 화면에서 저장한 조건을 지금 구조로 읽는다. 임대 예산을 버리는 것 말고는 20261213000200_drop_person_conditions.sql과 규칙이 같다. */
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
      const { adoptedOn, ...rest } = child as Record<string, unknown>;
      // 입양일로 신생아가구가 될 수 있던 자녀는 출생 연월을 비워 '확인 필요'로 남긴다.
      return adoptedOn ? { ...rest, bornOn: null } : rest;
    });
  }
  return upgraded;
}
