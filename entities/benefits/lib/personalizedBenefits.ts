import regions from '../../../data/regions.json' with { type: 'json' };
import type { HouseholdProfile } from '../../household-profiles/model/types';
import {
  ApplicationStatus,
  getApplicationStatus,
} from '../../housing-notices/lib/getApplicationStatus.ts';
import { getNoticeHousingCosts } from '../../housing-notices/lib/getNoticeHousingCosts.ts';
import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import { HousingCostContract, MyhomePdfStatus } from '../../housing-notices/model/myhomeCatalog.ts';
import type { MyhomeNoticeDetail } from '../../housing-notices/model/myhomeNoticeDetails';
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
  return benefits.flatMap((benefit) => {
    if (benefit.relevance === BenefitRelevance.INCIDENTAL) return [];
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

type NoticeResult =
  | { source: 'sample'; notice: MyhomeNoticeDetail; current?: MyhomeCatalogItem }
  | { source: 'catalog'; notice: MyhomeCatalogItem; current?: MyhomeCatalogItem };

export function housingBenefitContext(
  result: NoticeResult,
  regionValue: string,
  optionValue: string,
  now: number,
): NoticeBenefitContext {
  const catalog = result.source === 'catalog' ? result.notice : result.current;
  const { kind } = result.notice;
  const costs = getNoticeHousingCosts(catalog);
  const rawRegions =
    catalog?.regions ?? (result.source === 'sample' ? [result.notice.location] : []);
  const normalized = [...rawRegions, ...new Set(costs.options.map(({ region }) => region))]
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
  const options = costs.options.filter((option) => option.region === region);
  const option = options.find(({ id }) => id === optionValue);
  const periodStatus =
    result.source === 'sample' && result.notice.applicationPeriods.length
      ? result.notice.applicationPeriods.map(({ opensOn, closesOn, opensAt, closesAt }) =>
          getApplicationStatus({ startsOn: opensOn, endsOn: closesOn, opensAt, closesAt }, now),
        )
      : [
          getApplicationStatus(
            catalog && { startsOn: catalog.startsOn, endsOn: catalog.endsOn },
            now,
          ),
        ];
  const cancelled = catalog?.pdfStatus === MyhomePdfStatus.CANCELLED;
  const referenceOnly =
    cancelled ||
    periodStatus.every((status) => status === ApplicationStatus.CLOSED) ||
    /^(접수마감|모집완료|마감|종료)$/.test(catalog?.noticeStatus?.replace(/\s/g, '') ?? '');
  const unverified =
    !result.current ||
    catalog?.pdfStatus === MyhomePdfStatus.CORRECTION_PENDING ||
    periodStatus.every((status) => status === ApplicationStatus.UNKNOWN);

  return {
    mode: BenefitMode.NOTICE,
    region,
    regions: supplyRegions,
    options,
    selectedOption: option?.id ?? '',
    optionSourceUrl: costs.sourceUrl,
    kind,
    property: {
      kind: option?.kind ?? (kind === MyhomeKind.SALE ? HousingCostContract.SALE : undefined),
      depositKrw: option?.depositKrw,
    },
    referenceOnly,
    unverified,
    cancelled,
  };
}
