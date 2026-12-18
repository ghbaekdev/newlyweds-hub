import regions from '../../../data/regions.json' with { type: 'json' };
import { type HouseholdProfile, MarriageStatus } from '../model/types.ts';
import { parseHousingConditions } from './parseHousingConditions.ts';
import { toHouseholdProfile } from './toHouseholdProfile.ts';

/** 로그인하지 않은 사람이 적용한 조건. 서버 DB에는 저장하지 않는다. */
export const guestProfileCookie = 'zipalim-guest-profile';
/** 로그인하지 않은 사람이 작성 중인 초안과 그 버전 */
export const guestDraftCookie = 'zipalim-guest-draft';
export const guestCookieMaxAge = 60 * 60 * 24 * 90;

/** 브라우저가 쿠키 하나에 받는 4096바이트에서 이름과 속성 몫을 뺀 길이 */
const maxCookieLength = 3800;
const maxRegions = 300;
const maxHouseholdSize = 2_147_483_647;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const regionMap: Record<string, readonly string[]> = regions;

export type GuestDraft<T> = { version: string | null; draft: T | null };

/** 쿠키에 담을 글자. 너무 길면 null */
export function encodeGuestValue(value: unknown): string | null {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const text = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
  return text.length > maxCookieLength ? null : text;
}

function decodeGuestValue(text: string | undefined): unknown {
  if (!text || text.length > maxCookieLength) return undefined;
  try {
    const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    return undefined;
  }
}

function isDate(value: unknown): value is string | null {
  if (value === null) return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000'))
    return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().startsWith(value);
}

function isDesiredRegion(value: unknown) {
  if (typeof value !== 'string') return false;
  const [province, district, extra] = value.split('|');
  if (extra !== undefined || district === '' || !Object.hasOwn(regionMap, province)) return false;
  return district === undefined || regionMap[province].includes(district);
}

function isResidence(province: unknown, district: unknown) {
  if (province === null) return district === null;
  return (
    typeof province === 'string' &&
    Object.hasOwn(regionMap, province) &&
    (district === null || (typeof district === 'string' && regionMap[province].includes(district)))
  );
}

/**
 * 브라우저가 보낸 값이라 폼이 받는 규칙으로 다시 확인한다. 하나라도 어긋나면 조건이 없는 것으로 본다.
 */
export function toGuestProfile(value: unknown): HouseholdProfile | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const {
    desired_regions: desired,
    applicant_residence_province: applicantProvince = null,
    applicant_residence_district: applicantDistrict = null,
    applicant_residence_since: applicantSince = null,
    partner_residence_province: partnerProvince = null,
    partner_residence_district: partnerDistrict = null,
    partner_residence_since: partnerSince = null,
    marriage_status: marriageStatus = null,
    marriage_registered_on: registeredOn = null,
    household_size: size = null,
  } = row;
  if (!Array.isArray(desired) || desired.length > maxRegions || !desired.every(isDesiredRegion))
    return null;
  if (
    !isResidence(applicantProvince, applicantDistrict) ||
    !isResidence(partnerProvince, partnerDistrict)
  )
    return null;
  if (!isDate(applicantSince) || !isDate(partnerSince) || !isDate(registeredOn)) return null;
  if (
    marriageStatus !== null &&
    !(Object.values(MarriageStatus) as unknown[]).includes(marriageStatus)
  )
    return null;
  if (
    size !== null &&
    (typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > maxHouseholdSize)
  )
    return null;
  const housing = parseHousingConditions(row.housing_conditions ?? null);
  if (housing === undefined) return null;
  return toHouseholdProfile({
    desired_regions: desired,
    applicant_residence_province: applicantProvince as string | null,
    applicant_residence_district: applicantDistrict as string | null,
    applicant_residence_since: applicantSince,
    partner_residence_province: partnerProvince as string | null,
    partner_residence_district: partnerDistrict as string | null,
    partner_residence_since: partnerSince,
    marriage_status: marriageStatus as HouseholdProfile['marriage_status'],
    marriage_registered_on: registeredOn,
    household_size: size,
    housing_conditions: housing,
  });
}

export function readGuestProfile(cookie: string | undefined) {
  return toGuestProfile(decodeGuestValue(cookie));
}

/**
 * 초안은 모양만 확인한다. 초안의 답은 적용할 때 `toGuestProfile`을 거쳐야 조건이 된다.
 */
export function readGuestDraft<T>(cookie: string | undefined): GuestDraft<T> {
  const empty = { version: null, draft: null };
  const value = decodeGuestValue(cookie);
  if (!value || typeof value !== 'object' || Array.isArray(value)) return empty;
  const { version, draft } = value as Record<string, unknown>;
  if (typeof version !== 'string' || !uuid.test(version)) return empty;
  if (draft == null) return { version, draft: null };
  if (typeof draft !== 'object' || Array.isArray(draft)) return empty;
  const { patch, nextStep } = draft as Record<string, unknown>;
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return empty;
  if (typeof nextStep !== 'number' || !Number.isInteger(nextStep) || nextStep < 0) return empty;
  return { version, draft: draft as T };
}
