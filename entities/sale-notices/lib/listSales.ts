import type { HouseholdProfile } from '../../household-profiles/model/types';
import { formatHousingLocations } from '../../housing-notices/lib/formatHousingLocations.ts';
import { indexHousingRecruitments } from '../../housing-notices/lib/indexHousingRecruitments.ts';
import { isHousingDetailTarget } from '../../housing-notices/lib/isHousingDetailTarget.ts';
import { isNewAnnouncement } from '../../housing-notices/lib/isNewAnnouncement.ts';
import { koreanToday } from '../../housing-notices/lib/koreanToday.ts';
import { toHousingNoticeSummary } from '../../housing-notices/lib/toHousingNoticeSummary.ts';
import { ApplicationStatus } from '../../housing-notices/model/applicationStatus.ts';
import type { MyhomeCatalogItem } from '../../housing-notices/model/myhomeCatalog';
import { MyhomePdfStatus } from '../../housing-notices/model/myhomeCatalog.ts';
import { MyhomeKind } from '../../housing-notices/model/types.ts';
import type { SaleListItem, SaleNotice, SaleSnapshot } from '../model/types';
import { SaleKind, SaleStatus } from '../model/types.ts';
import { formatMonthDay, hasNewlywedSupply, newlywedSupply } from './formatSale.ts';
import { announcementKey, latestCorrectionFirst } from './saleCorrections.ts';
import { saleRegionMarks } from './saleRegionMarks.ts';
import { saleStatus } from './saleStatus.ts';

/** 경쟁률을 볼 수 있게 마감한 공고를 남겨 두는 기간 */
const CLOSED_DAYS = 60;
const DAY = 86_400_000;

type Input = {
  /** 청약홈 공고를 불러오지 못했으면 null */
  snapshot: SaleSnapshot | null;
  catalog: MyhomeCatalogItem[];
  household: HouseholdProfile | null;
  now: number;
};

const catalogStatus: Record<ApplicationStatus, SaleStatus> = {
  [ApplicationStatus.OPEN]: SaleStatus.OPEN,
  [ApplicationStatus.UPCOMING]: SaleStatus.UPCOMING,
  [ApplicationStatus.CLOSED]: SaleStatus.CLOSED,
  [ApplicationStatus.UNKNOWN]: SaleStatus.UNKNOWN,
};

const closedRecently = (closesOn: string, today: string) =>
  Date.parse(today) - Date.parse(closesOn) <= CLOSED_DAYS * DAY;

/** 청약홈 공고와, 청약홈에 없는 카탈로그 분양 공고를 한 목록으로 만든다. */
export function listSales({ snapshot, catalog, household, now }: Input): SaleListItem[] {
  const today = koreanToday(now);
  const sales = snapshot?.notices ?? [];
  const recruitments = indexHousingRecruitments(catalog);
  // 묶은 뒤에 정정공고가 대표가 됐거나 따로 올라왔을 수 있어
  // 지금의 대표 공고와, 정정 표시를 뗀 제목이 같은 공고도 함께 뺀다.
  const linked = new Set(
    sales.flatMap(({ catalogSlugs }) =>
      catalogSlugs.flatMap((slug) => [slug, recruitments.get(slug)?.slug ?? slug]),
    ),
  );
  const linkedKeys = new Set(catalog.filter(({ slug }) => linked.has(slug)).map(announcementKey));
  return [
    ...sales
      .filter(({ application }) => closedRecently(application.endsOn, today))
      .map((notice) => fromApplyhome(notice, today)),
    ...withoutSuperseded(
      catalog
        .filter((notice) => !linkedKeys.has(announcementKey(notice)))
        .filter(
          ({ kind, slug, duplicateOf, pdfStatus }) =>
            kind === MyhomeKind.SALE &&
            !linked.has(slug) &&
            !duplicateOf &&
            pdfStatus !== MyhomePdfStatus.CANCELLED,
        ),
    ).flatMap((notice) => fromCatalog(notice, now, today)),
  ].map((item) => ({
    ...item,
    isNew: item.status !== SaleStatus.CLOSED && isNewAnnouncement(item.announceDate, today),
    marks: saleRegionMarks(household, item.regions),
  }));
}

/** 원공고와 정정공고가 따로 남아 있으면 마지막 정정공고만 남긴다. */
function withoutSuperseded(notices: MyhomeCatalogItem[]) {
  const latest = new Map<string, MyhomeCatalogItem>();
  for (const notice of notices) {
    const key = announcementKey(notice);
    const other = latest.get(key);
    if (!other || latestCorrectionFirst(notice, other) < 0) latest.set(key, notice);
  }
  return [...latest.values()];
}

type UnmarkedItem = Omit<SaleListItem, 'isNew' | 'marks'>;

function fromApplyhome(notice: SaleNotice, today: string): UnmarkedItem {
  const prices = notice.houseTypes.flatMap(({ topPriceManwon }) => topPriceManwon ?? []);
  const firstRank = notice.firstRank.map(({ startsOn }) => startsOn).sort()[0];
  return {
    href: `/housing/sales/${notice.id}`,
    title: notice.title,
    kind: notice.kind,
    regions: [notice.region],
    location: notice.location,
    status: saleStatus(notice.application, today),
    opensOn: notice.application.startsOn,
    closesOn: notice.application.endsOn,
    announceDate: notice.announceDate,
    totalUnits: notice.totalUnits,
    minPriceManwon: prices.length ? Math.min(...prices) : null,
    newlywed: newlywedSupply(notice),
    hasNewlywedUnits: hasNewlywedSupply(notice),
    schedule: [
      ...(notice.special ? [`특별공급 ${formatMonthDay(notice.special.startsOn)}`] : []),
      ...(firstRank ? [`1순위 ${formatMonthDay(firstRank)}`] : []),
      ...(notice.winnersOn ? [`발표 ${formatMonthDay(notice.winnersOn)}`] : []),
    ],
  };
}

/** 공고문 정리 내용은 읽지 않고 기관 목록의 값만 쓴다. */
function fromCatalog(notice: MyhomeCatalogItem, now: number, today: string): UnmarkedItem[] {
  const summary = toHousingNoticeSummary(notice, null, now);
  const opensOn = summary.opensAt === null ? null : koreanToday(summary.opensAt);
  const closesOn = summary.closesAt === null ? null : koreanToday(summary.closesAt);
  const recent = closesOn !== null && closedRecently(closesOn, today);
  if (!recent && !isHousingDetailTarget(notice, null, now)) return [];

  const town = notice.title.includes(SaleKind.NEWLYWED_TOWN);
  return [
    {
      href: `/housing/${notice.slug}`,
      title: notice.title,
      kind: town ? SaleKind.NEWLYWED_TOWN : SaleKind.PUBLIC,
      regions: summary.regions,
      location: formatHousingLocations(summary.regions).summary,
      status: catalogStatus[summary.applicationStatus],
      opensOn,
      closesOn,
      announceDate: notice.announceDate,
      totalUnits: null,
      minPriceManwon: null,
      newlywed: null,
      hasNewlywedUnits: town,
      schedule: catalogSchedule(opensOn, closesOn, today),
    },
  ];
}

function catalogSchedule(opensOn: string | null, closesOn: string | null, today: string) {
  // 상시 모집은 해를 넘겨 끝나기도 한다.
  const show = (date: string) =>
    date.slice(0, 4) === today.slice(0, 4) ? formatMonthDay(date) : date.replaceAll('-', '.');
  if (opensOn && closesOn) return [`접수 ${show(opensOn)} ~ ${show(closesOn)}`];
  if (closesOn) return [`${show(closesOn)} 마감`];
  return opensOn ? [`${show(opensOn)} 접수 시작`] : [];
}
