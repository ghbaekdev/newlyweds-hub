import type { HousingConditions } from '../model/types';

const money = [
  'depositCapKrw',
  'monthlyRentCapKrw',
  'assessedHouseholdIncomeKrw',
  'totalAssetsKrw',
  'vehicleValueKrw',
  'subscriptionPayments',
] as const;
const birthYears = ['applicantBirthYear', 'partnerBirthYear'] as const;
const flags = [
  'dualIncome',
  'hasVehicle',
  'singleParent',
  'supportedSingleParent',
  'pregnant',
  'accessibleHousingEligible',
  'benefitRecipient',
  'nearPovertyEligible',
  'hasHousingSubscription',
] as const;

function isDateOrMonth(value: unknown): value is string | null {
  if (value === null) return true;
  if (
    typeof value !== 'string' ||
    !/^\d{4}-(0[1-9]|1[0-2])(?:-\d{2})?$/.test(value) ||
    value.startsWith('0000')
  )
    return false;
  const day = value.length === 7 ? value + '-01' : value;
  const date = new Date(day + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(day);
}

function isBirthYear(value: unknown) {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1900 &&
    value <= new Date().getFullYear()
  );
}

function validChild(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const child = value as Record<string, unknown>;
  return (
    Object.keys(child).length === 2 &&
    isDateOrMonth(child.bornOn) &&
    isDateOrMonth(child.adoptedOn) &&
    (!child.bornOn ||
      !child.adoptedOn ||
      child.bornOn.slice(0, 7) <= child.adoptedOn.slice(0, 7)) &&
    (!child.bornOn ||
      !child.adoptedOn ||
      child.bornOn.length !== child.adoptedOn.length ||
      child.bornOn <= child.adoptedOn)
  );
}

export function parseHousingConditions(value: unknown): HousingConditions | null | undefined {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  for (const [key, entry] of Object.entries(value)) {
    if ((money as readonly string[]).includes(key)) {
      if (
        entry !== null &&
        (typeof entry !== 'number' || !Number.isSafeInteger(entry) || entry < 0)
      )
        return undefined;
    } else if ((birthYears as readonly string[]).includes(key)) {
      if (entry !== null && !isBirthYear(entry)) return undefined;
    } else if ((flags as readonly string[]).includes(key)) {
      if (entry !== null && typeof entry !== 'boolean') return undefined;
    } else if (key === 'householdHomeOwnership') {
      if (![null, 'owned', 'not_owned', 'unknown'].includes(entry)) return undefined;
    } else if (key === 'children') {
      if (
        entry !== null &&
        (!Array.isArray(entry) || entry.length > 30 || !entry.every(validChild))
      )
        return undefined;
    } else return undefined;
  }
  const result = value as HousingConditions;
  if (result.hasVehicle === false && result.vehicleValueKrw != null && result.vehicleValueKrw > 0)
    return undefined;
  if (result.hasHousingSubscription === false && (result.subscriptionPayments ?? 0) > 0)
    return undefined;
  return result;
}
