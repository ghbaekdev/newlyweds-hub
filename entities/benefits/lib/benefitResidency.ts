import type { BenefitContext } from '../model/personalizedBenefits';
import { BenefitMode } from '../model/personalizedBenefits.ts';
import { EligibilityScope } from '../model/types.ts';
import { householdAddresses } from './personalizedBenefits.ts';

export function dateYearsBefore(date: string, years: number) {
  const [year, month, day] = date.split('-').map(Number);
  const maxDay = new Date(Date.UTC(year - years, month, 0)).getUTCDate();
  return `${year - years}-${String(month).padStart(2, '0')}-${String(Math.min(day, maxDay)).padStart(2, '0')}`;
}

export function registeredResidency(
  context: BenefitContext,
  region: string,
  scope: EligibilityScope,
  asOf: string,
  minimumMonths = 0,
): boolean | undefined {
  if (context.mode === BenefitMode.MOVE) return undefined;
  const [province, district] = region.split('|');
  const matches = householdAddresses(context.profile).map((address) => {
    if (!address.province) return undefined;
    if (address.province !== province) return false;
    if (district && !address.district) return undefined;
    if (district && address.district !== district) return false;
    if (!minimumMonths) return true;
    if (!address.since) return undefined;
    const [year, month, day] = asOf.split('-').map(Number);
    const boundary = new Date(Date.UTC(year, month - 1 - minimumMonths, 1));
    const boundaryYear = boundary.getUTCFullYear();
    const boundaryMonth = boundary.getUTCMonth() + 1;
    const maxDay = new Date(Date.UTC(boundaryYear, boundaryMonth, 0)).getUTCDate();
    const latestStart = `${boundaryYear}-${String(boundaryMonth).padStart(2, '0')}-${String(Math.min(day, maxDay)).padStart(2, '0')}`;
    // The profile stores month-only input as the first day of that month.
    if (address.since.length === 10 && !address.since.endsWith('-01')) {
      return address.since <= latestStart;
    }
    if (address.since.length !== 7 && address.since.length !== 10) return undefined;
    const startMonth = latestStart.slice(0, 7);
    const residenceMonth = address.since.slice(0, 7);
    if (residenceMonth === startMonth) return Math.min(day, maxDay) === maxDay ? true : undefined;
    return residenceMonth < startMonth;
  });

  return scope === EligibilityScope.APPLICANT
    ? matches[0]
    : scope === EligibilityScope.BOTH
      ? matches.includes(false)
        ? false
        : matches.every((match) => match === true)
          ? true
          : undefined
      : matches.includes(true)
        ? true
        : matches.every((match) => match === false)
          ? false
          : undefined;
}
