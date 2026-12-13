import regions from '../../../data/regions.json' with { type: 'json' };
import type { HouseholdProfile } from '../../household-profiles/model/types';
import { MarriageStatus } from '../../household-profiles/model/types.ts';
import { getNoticeHousingCosts } from '../../housing-notices/lib/getNoticeHousingCosts.ts';
import { housingApplicationStatus } from '../../housing-notices/lib/housingApplicationPeriod.ts';
import { ApplicationStatus } from '../../housing-notices/model/applicationStatus.ts';
import type { HousingFacts } from '../../housing-notices/model/housingDetail';
import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import { HousingCostContract, MyhomePdfStatus } from '../../housing-notices/model/myhomeCatalog.ts';
import { MyhomeKind } from '../../housing-notices/model/types.ts';
import type {
  AddressRole,
  BenefitCandidate,
  BenefitContext,
  NoticeBenefitContext,
} from '../model/personalizedBenefits';
import { BenefitGroup, BenefitMode } from '../model/personalizedBenefits.ts';
import type { Benefit } from '../model/types';
import { BenefitCategory, BenefitLevel, BenefitRelevance } from '../model/types.ts';
import { audienceRelevance, isNewlywedOnly } from './benefitAudience.ts';

const regionMap: Record<string, string[]> = regions;
const provinces = Object.keys(regionMap);

export function getBenefitGroup(benefit: Benefit) {
  switch (benefit.category) {
    case BenefitCategory.HOUSING_LOAN:
    case BenefitCategory.HOUSING_RENT:
    case BenefitCategory.HOUSING_PURCHASE:
    case BenefitCategory.HOUSING_SUPPLY:
      return BenefitGroup.HOUSING;
    default:
      return BenefitGroup.LIFE;
  }
}

export function parseBenefitRegion(value: string) {
  const [prefix, ...parts] = value.trim().split(/[|\s]+/);
  const province = provinces.find(
    (name) => name === prefix || (prefix.length >= 2 && name.startsWith(prefix)),
  );
  if (!province) return undefined;
  const district = regionMap[province].find((name) => parts.join('').startsWith(name));
  return { province, district, value: district ? `${province}|${district}` : province };
}

function matchesRegion(benefit: Benefit, region: string, approximate = false) {
  if (!region || !benefit.sido) return false;
  const [province, district] = region.split('|');
  if (benefit.sido !== province) return false;
  return (
    benefit.level === BenefitLevel.SIDO ||
    (benefit.level === BenefitLevel.SIGUNGU &&
      (district ? district === benefit.sigungu : approximate))
  );
}

export function householdAddresses(profile: HouseholdProfile | null | undefined) {
  return [
    {
      role: 'applicant',
      province: profile?.applicant_residence_province,
      district: profile?.applicant_residence_district,
      since: profile?.applicant_residence_since,
    },
    {
      role: 'partner',
      province: profile?.partner_residence_province,
      district: profile?.partner_residence_district,
      since: profile?.partner_residence_since,
    },
  ] as const;
}

function isHousingCost(benefit: Benefit, kind: MyhomeKind) {
  if (benefit.category === BenefitCategory.HOUSING_RENT) return kind === MyhomeKind.RENT;
  if (benefit.category === BenefitCategory.HOUSING_PURCHASE) return kind === MyhomeKind.SALE;
  if (benefit.category !== BenefitCategory.HOUSING_LOAN) return false;
  const rental = /전세|월세|임차|임대보증금/.test(benefit.name);
  const sale = /구입|구매|매매|매입(?!임대)|디딤돌|모기지/.test(benefit.name);
  if (rental === sale) return true;
  return kind === MyhomeKind.RENT ? rental : sale;
}

export function findBenefitCandidates(
  benefits: Benefit[],
  context: BenefitContext,
  kind?: MyhomeKind,
): BenefitCandidate[] {
  const isSingle = context.profile?.marriage_status === MarriageStatus.OTHER;
  return benefits.flatMap((benefit) => {
    const relevance = audienceRelevance(benefit, null);
    if (relevance === null || relevance === BenefitRelevance.INCIDENTAL) return [];
    if (isSingle && isNewlywedOnly(benefit)) return [];
    if (context.mode === BenefitMode.NOTICE && kind && !isHousingCost(benefit, kind)) return [];
    const addressRoles: AddressRole[] = [];
    if (benefit.level === BenefitLevel.NATIONAL) return [{ benefit, addressRoles }];
    if (context.mode !== BenefitMode.CURRENT) {
      return matchesRegion(benefit, context.region, context.mode === BenefitMode.NOTICE)
        ? [{ benefit, addressRoles }]
        : [];
    }
    for (const { role, province, district } of householdAddresses(context.profile)) {
      if (province && matchesRegion(benefit, district ? `${province}|${district}` : province)) {
        addressRoles.push(role);
      }
    }
    return addressRoles.length ? [{ benefit, addressRoles }] : [];
  });
}

type NoticeResult = {
  notice: MyhomeCatalogItem;
  facts?: Pick<HousingFacts, 'regions' | 'application'> | null;
  /** 공식 목록에서 지금 상태를 확인하지 못한 공고 */
  unverified: boolean;
};

export function housingBenefitContext(
  { notice, facts, unverified }: NoticeResult,
  regionValue: string,
  optionValue: string,
  now: number,
): NoticeBenefitContext {
  const { kind } = notice;
  const costOptions = getNoticeHousingCosts(notice);
  const rawRegions =
    facts?.regions.map(({ sido, sigungu }) => [sido, sigungu].filter(Boolean).join(' ')) ??
    notice.regions;
  const normalized = [...rawRegions, ...new Set(costOptions.map(({ region }) => region))]
    .map(parseBenefitRegion)
    .filter((region) => region !== undefined);
  const supplyRegions = Array.from(
    new Set(
      normalized
        .filter(
          ({ province, district }) =>
            district ||
            !normalized.some((region) => region.province === province && region.district),
        )
        .map(({ value }) => value),
    ),
  ).map((value) => ({ value, label: value.replace('|', ' ') }));

  const region =
    supplyRegions.find(({ value }) => value === regionValue)?.value ??
    (supplyRegions.length === 1 ? supplyRegions[0].value : '');
  const options = costOptions.filter((option) => option.region === region);
  const option = options.find(({ id }) => id === optionValue);
  const status = housingApplicationStatus(notice, facts, now);
  const cancelled = notice.pdfStatus === MyhomePdfStatus.CANCELLED;
  const referenceOnly =
    cancelled ||
    status === ApplicationStatus.CLOSED ||
    /^(접수마감|모집완료|마감|종료)$/.test(notice.noticeStatus?.replace(/\s/g, '') ?? '');

  return {
    mode: BenefitMode.NOTICE,
    region,
    regions: supplyRegions,
    options,
    selectedOption: option?.id ?? '',
    kind,
    property: {
      kind: option?.kind ?? (kind === MyhomeKind.SALE ? HousingCostContract.SALE : undefined),
      depositKrw: option?.depositKrw,
    },
    referenceOnly,
    unverified:
      unverified ||
      notice.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING ||
      status === ApplicationStatus.UNKNOWN,
    cancelled,
  };
}
