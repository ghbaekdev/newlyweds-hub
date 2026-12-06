import type { HouseholdProfile } from '../../household-profiles/model/types';
import rental from '../data/rent-21590-housing-costs.json' with { type: 'json' };
import monthlyRents from '../data/rent-21590-monthly-rents.json' with { type: 'json' };
import wolamReviewed from '../data/rent-21614-reviewed.json' with { type: 'json' };
import type { MyhomeCatalogItem } from '../model/myhomeCatalog';
import { MyhomePdfStatus } from '../model/myhomeCatalog.ts';
import {
  type HousingMatchRoute,
  type HousingRentOption,
  MatchStatus,
} from './matchHousingRoutes.ts';
import { matchNoticeRegions } from './matchNoticeRegions.ts';

const maeip = {
  id: rental.noticeId,
  hash: rental.pdfHash,
  asOf: '2026-11-19',
  marriageFrom: '2019-11-19',
  period: {
    group: '인터넷 청약',
    opensOn: '2026-12-01',
    closesOn: '2026-12-03',
    opensAt: '10:00',
    closesAt: '16:00',
    sourcePage: 6,
  },
  familyPage: 3,
  homelessPage: 3,
  incomePage: 4,
  twoPersonIncome: { single: 4693016, dual: 5866270 },
  incomeBySize: {
    single: [3432027, 4693016, 5717900, 6161541, 6528890, 6934384],
    dual: [4194699, 5866270, 7351586, 7921982, 8394287, 8915637],
  },
  assetsPage: 4,
} as const;
const wolam = {
  id: '2015122300021137',
  hash: wolamReviewed.pdfHash,
  asOf: '2026-11-25',
  marriageFrom: '2019-11-25',
  period: {
    group: '인터넷 청약',
    opensOn: '2026-12-08',
    closesOn: '2026-12-10',
    opensAt: '10:00',
    closesAt: '16:00',
    sourcePage: 10,
  },
  familyPage: 5,
  homelessPage: 3,
  incomePage: 6,
  twoPersonIncome: { single: 6452897, dual: 7626151 },
  incomeBySize: {
    single: [undefined, 6452897, 8168429, 8802202, 9326985, 9906263],
    dual: [undefined, 7626151, 9802115, 10562642, 11192382, 11887516],
  },
  assetsPage: 6,
} as const;
const wolamRegion = '경기도|의왕시';
const wolamCostKinds = ['기본', '보증금 증액 최대 전환', '보증금 감액 최대 전환'];
const rentsByRow = new Map(
  monthlyRents.map(([id, reduced, regular]) => [id, { reduced, regular }]),
);

type ConditionKey =
  | 'family'
  | 'homeless'
  | 'income'
  | 'assets'
  | 'subscription'
  | 'accessibility'
  | 'local'
  | 'reduced'
  | 'restrictions';
type Condition = HousingMatchRoute['conditions'][number] & { key: ConditionKey };
type ReviewedRoute = Omit<HousingMatchRoute, 'conditions'> & { conditions: Condition[] };
type Query = Record<string, string | string[] | undefined>;

function answer(value: Query[string], known?: boolean) {
  const result = value === 'yes' ? true : value === 'no' ? false : known;
  return result === undefined
    ? MatchStatus.UNKNOWN
    : result
      ? MatchStatus.ELIGIBLE
      : MatchStatus.INELIGIBLE;
}

export function getReviewedHousingRoutes(
  notice: MyhomeCatalogItem | undefined,
  profile: HouseholdProfile | null | undefined,
  query: Query = {},
  desired: string[] = [],
) {
  if (!notice?.pdfUrl || notice.pdfStatus !== MyhomePdfStatus.PARSED || notice.duplicateOf)
    return undefined;

  const officialUrl = notice.resolvedOfficialUrl ?? notice.officialUrl;
  if (!officialUrl || !URL.canParse(officialUrl)) return undefined;
  const official = new URL(officialUrl);
  if (official.hostname !== 'apply.lh.or.kr') return undefined;
  const source = [maeip, wolam].find(
    ({ hash, id }) => hash === notice.pdfHash && official.searchParams.get('panId') === id,
  );
  if (!source) return undefined;
  if (notice.documentRevision && notice.documentRevision !== `lh:${source.id}`) return undefined;

  if (query.matchVersion !== source.hash) query = {};
  const confirmed = query.matchProfile === 'yes' && Boolean(profile);
  const saved = profile?.housing_conditions;
  const marriedOn = profile?.marriage_registered_on;
  const ageLimit = `${Number(source.asOf.slice(0, 4)) - 7}${source.asOf.slice(4)}`;
  const youngChild =
    saved?.pregnant === true ||
    saved?.children?.some(
      ({ bornOn }) => bornOn?.length === 10 && bornOn > ageLimit && bornOn <= source.asOf,
    );
  const familyFromProfile =
    ((saved || (confirmed && source === maeip)) &&
      profile?.marriage_status === 'married' &&
      ((marriedOn && marriedOn >= source.marriageFrom && marriedOn <= source.asOf) ||
        (saved && youngChild))) ||
    (saved?.singleParent === true && youngChild)
      ? true
      : undefined;
  const area =
    profile?.applicant_residence_province && profile.applicant_residence_district
      ? `${profile.applicant_residence_province}|${profile.applicant_residence_district}`
      : undefined;
  const localFromProfile =
    (confirmed || saved) &&
    area &&
    profile?.applicant_residence_since &&
    profile.applicant_residence_since.slice(0, 7) < source.asOf.slice(0, 7)
      ? matchNoticeRegions([wolamRegion], [area]).matched.length > 0
      : undefined;

  const applicantIncome = profile?.applicant_monthly_income_krw;
  const partnerIncome = profile?.partner_monthly_income_krw;
  const hasComparableIncome =
    query.profileIncome === 'yes' &&
    profile?.household_size === 2 &&
    typeof applicantIncome === 'number' &&
    typeof partnerIncome === 'number';
  const incomeMaximum = hasComparableIncome
    ? source.twoPersonIncome[applicantIncome > 0 && partnerIncome > 0 ? 'dual' : 'single']
    : undefined;
  // A higher amount may still qualify for an exception or an adjusted threshold.
  const savedIncomeLimit =
    profile?.household_size && saved?.dualIncome != null
      ? source.incomeBySize[saved.dualIncome ? 'dual' : 'single'][profile.household_size - 1]
      : undefined;
  const reducedStatus = [
    saved?.benefitRecipient,
    saved?.supportedSingleParent,
    saved?.nearPovertyEligible,
  ];
  const reducedFromProfile = reducedStatus.includes(true)
    ? true
    : reducedStatus.every((value) => value === false)
      ? false
      : undefined;
  const exemption =
    source === maeip && profile?.marriage_status === 'married' && reducedFromProfile;
  const incomeFromProfile =
    exemption ||
    (savedIncomeLimit !== undefined &&
      saved?.assessedHouseholdIncomeKrw != null &&
      saved.assessedHouseholdIncomeKrw <= savedIncomeLimit) ||
    (incomeMaximum !== undefined &&
      typeof applicantIncome === 'number' &&
      typeof partnerIncome === 'number' &&
      applicantIncome + partnerIncome <= incomeMaximum)
      ? true
      : undefined;
  const assessedVehicle = saved?.hasVehicle === false ? 0 : saved?.vehicleValueKrw;
  const assetsFromProfile =
    exemption ||
    (saved?.totalAssetsKrw != null &&
      assessedVehicle != null &&
      saved.totalAssetsKrw <= 345000000 &&
      assessedVehicle <= 45420000)
      ? true
      : undefined;
  const homeFromProfile =
    saved?.householdHomeOwnership === 'owned'
      ? false
      : saved?.householdHomeOwnership === 'not_owned'
        ? true
        : undefined;

  function condition(
    key: ConditionKey,
    label: string,
    page: number,
    known?: boolean,
    value = query[key],
  ): Condition {
    return { key, label, page, status: answer(value, known) };
  }

  const common: Condition[] = [
    condition(
      'family',
      source === wolam
        ? '혼인 7년 이내 또는 6세 이하 자녀를 둔 신혼부부, 예비신혼부부, 6세 이하 자녀를 둔 한부모 요건'
        : '신혼부부·예비신혼부부·한부모·유자녀 혼인가구·신생아 가구 중 하나의 요건',
      source.familyPage,
      familyFromProfile,
    ),
    condition(
      'homeless',
      '공고 기준 세대원 전원의 무주택 요건',
      source.homelessPage,
      homeFromProfile,
    ),
    condition(
      'income',
      source === maeip
        ? '세대 월평균소득 기준 충족 또는 공고상 소득 검증 면제'
        : '가구원 수·맞벌이·가산 항목을 반영한 세대 월평균소득 기준',
      source.incomePage,
      incomeFromProfile,
    ),
    condition(
      'assets',
      source === maeip
        ? '총자산·자동차가액 기준 충족 또는 공고상 자산 검증 면제'
        : '총자산 3억 4,500만 원·자동차 4,542만 원 이하 (출생자녀 가산 반영)',
      source.assetsPage,
      assetsFromProfile,
    ),
    condition('restrictions', '신청자 요건 및 공고의 신청 제한 사항', source === wolam ? 5 : 13),
  ];

  let routes: ReviewedRoute[];
  if (source === wolam) {
    const subscription = condition(
      'subscription',
      '입주 전 청약통장 가입 증명 요건',
      6,
      saved?.hasHousingSubscription === true ? true : undefined,
    );
    const accessibility = condition(
      'accessibility',
      '주거약자 요건',
      9,
      saved?.accessibleHousingEligible ?? undefined,
    );
    const local = condition(
      'local',
      '공고일 기준 신청자 본인의 의왕시 거주 요건',
      8,
      localFromProfile,
    );
    routes = [false, true].flatMap((accessible) =>
      [false, true].map((priority) => ({
        id: `${accessible ? 'accessible' : 'standard'}-${priority ? 'priority' : 'general'}`,
        label: `${accessible ? '주거약자용 ' : ''}${priority ? '우선공급' : '일반공급'}`,
        region: wolamRegion,
        period: source.period,
        conditions: [
          ...common,
          subscription,
          ...(accessible ? [accessibility] : []),
          ...(priority ? [local] : []),
        ],
        options: wolamReviewed.fields.rent
          .filter(({ routeIds }) =>
            routeIds.includes(
              `${accessible ? 'accessible-' : ''}${priority ? 'priority' : 'general'}`,
            ),
          )
          .map(({ unit, condition, depositKrw, monthlyRentKrw, page }) => ({
            id: `${unit.replace('블록 ', '-')}-${wolamCostKinds.indexOf(condition)}`,
            label: `의왕월암 ${unit}`,
            kind: condition,
            depositKrw,
            monthlyRentKrw,
            page,
          })),
        costsComplete: false,
      })),
    );
  } else {
    const reducedLabel = '수급자·지원대상 한부모가족·차상위계층 임대조건';
    const reduced = query.reduced;
    const lowIncome = condition('reduced', reducedLabel, 2, reducedFromProfile);
    const standard = condition(
      'reduced',
      '그 외 임대조건 적용 대상',
      2,
      reducedFromProfile === undefined ? undefined : !reducedFromProfile,
      reduced === 'yes' ? 'no' : reduced === 'no' ? 'yes' : undefined,
    );
    routes = Object.entries(rental.options).flatMap(([district, units]) => {
      const region = `경기도|${district}`;
      if (desired.length && !matchNoticeRegions(desired, [region]).matched.length) return [];
      return [true, false].map((discount) => ({
        id: `${region}-${discount ? 'discount' : 'standard'}`,
        label: discount ? reducedLabel : '그 외 신청자 임대조건',
        region,
        period: source.period,
        conditions: [...common, discount ? lowIncome : standard],
        options: units.map(([id, area, floorArea, deposit]): HousingRentOption => ({
          id: String(id),
          label: `목록 ${id}번 · ${area} · ${floorArea}㎡`,
          kind: '기본',
          depositKrw: Number(deposit),
          monthlyRentKrw: rentsByRow.get(Number(id))?.[discount ? 'reduced' : 'regular'],
          sourceUrl: rental.sourceUrl,
          page: 2,
        })),
        costsComplete: false,
      }));
    });
  }
  return { asOf: source.asOf, pdfUrl: notice.pdfUrl, version: source.hash, routes };
}

export function getPublicHousingGuide(notice: MyhomeCatalogItem | undefined) {
  const reviewed = getReviewedHousingRoutes(notice, null);
  if (!reviewed) return undefined;

  const pageLink = (page: number) => `${reviewed.pdfUrl.split('#')[0]}#page=${page}`;
  return {
    asOf: reviewed.asOf,
    routes: reviewed.routes.map(({ id, label, region, period, conditions, options }) => ({
      id,
      label,
      region,
      period,
      href: period.sourcePage ? pageLink(period.sourcePage) : reviewed.pdfUrl,
      conditions: conditions.map(({ key, label, page }) => ({ key, label, href: pageLink(page) })),
      options: options.map(({ sourceUrl, page, ...option }) => ({
        ...option,
        href: sourceUrl ?? pageLink(page),
      })),
    })),
  };
}
