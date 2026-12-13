/** 청약홈은 숫자를 문자열로도 주고, 값이 없으면 빈 값이나 '-'를 준다. */
export function toNumber(value: unknown) {
  const text = String(value ?? '')
    .replaceAll(',', '')
    .trim();
  return /^\d+(?:\.\d+)?$/.test(text) ? Number(text) : null;
}

export const toCount = (value: unknown) => toNumber(value) ?? 0;

export const toText = (value: unknown) => String(value ?? '').trim() || null;

/** '084.9772A' → '84.9772A' */
export const houseTypeName = (value: unknown) => String(value ?? '').replace(/^0+(?=\d)/, '');
