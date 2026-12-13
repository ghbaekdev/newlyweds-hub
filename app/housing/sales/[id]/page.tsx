import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import SaleNoticeView from '@/views/sale-notices/ui/SaleNoticeView';

import LocationPreview from '@/widgets/housing-map-panels/ui/LocationPreview';

import { mapNoticeKey } from '@/features/housing-map/lib/mapNoticeKey';
import { toPreviewPlaces } from '@/features/housing-map/lib/toPreviewPlaces';
import NoticeMapLink from '@/features/housing-map/ui/NoticeMapLink';
import { saleSearchParams } from '@/features/sale-filters/lib/saleSearchParams';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getGeocodedAddresses } from '@/entities/geocoded-addresses/api/getGeocodedAddresses';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
import { getMyhomeCatalog } from '@/entities/housing-notices/api/getMyhomeCatalog';
import { koreanToday } from '@/entities/housing-notices/lib/koreanToday';
import { getSaleSnapshot } from '@/entities/sale-notices/api/getSaleSnapshot';
import { saleRegionMarks } from '@/entities/sale-notices/lib/saleRegionMarks';
import { saleStatus } from '@/entities/sale-notices/lib/saleStatus';
import { SaleRegionMark } from '@/entities/sale-notices/model/types';
import type { SaleNotice } from '@/entities/sale-notices/model/types';

import Badge from '@/shared/ui/Badge';

import { pageMetadata, saleNoticePath } from '../../../_lib/seo';

type Props = PageProps<'/housing/sales/[id]'>;

async function findSale(id: string) {
  const snapshot = await getSaleSnapshot();
  const notice = snapshot?.notices.find((item) => item.id === id);
  if (!notice) notFound();
  return notice;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const notice = await findSale((await params).id);
  return pageMetadata(
    saleNoticePath(notice.id),
    notice.title,
    [notice.location, notice.kind, '신혼부부 특별공급 물량과 청약 일정을 확인하세요.'].join(' · '),
  );
}

export default async function Page({ params, searchParams }: Props) {
  const [notice, now] = await Promise.all([findSale((await params).id), requestTime()]);
  return (
    <SaleNoticeView
      notice={notice}
      status={saleStatus(notice.application, koreanToday(now))}
      backLink={
        <Suspense fallback={<SaleListLink href="/housing/sales" />}>
          <SaleListReturn searchParams={searchParams} />
        </Suspense>
      }
      regionMarks={
        <Suspense>
          <RegionMarks notice={notice} />
        </Suspense>
      }
      mapLink={
        <Suspense>
          <SaleMapButton notice={notice} now={now} />
        </Suspense>
      }
      locationPreview={
        <Suspense fallback={<p>{notice.address}</p>}>
          <SaleLocation notice={notice} now={now} />
        </Suspense>
      }
    />
  );
}

/**
 * 좌표를 찾지 못했거나 주소 사전을 읽지 못하면 주소만 보여준다.
 * 지도 화면이 이 공고를 보여주지 않으면(마감 등) "지도에서 보기"를 뺀다.
 */
async function SaleLocation({ notice, now }: SaleMapProps) {
  const { places, href } = await saleMapState({ notice, now });
  if (!places) return <p>{notice.address}</p>;
  return (
    <LocationPreview places={places} mapHref={href} appKey={process.env.KAKAO_JAVASCRIPT_KEY} />
  );
}

async function SaleMapButton(props: SaleMapProps) {
  const { places, href } = await saleMapState(props);
  return places && href ? <NoticeMapLink href={href} /> : null;
}

type SaleMapProps = { notice: SaleNotice; now: number };

/** 미리보기에 찍을 주소와, 지도 화면이 이 공고를 보여줄 때의 주소. 읽기는 모두 캐시된다. */
async function saleMapState({ notice, now }: SaleMapProps) {
  const [geocoded, catalog, snapshot] = await Promise.all([
    getGeocodedAddresses().catch(() => []),
    getMyhomeCatalog().catch(() => null),
    getSaleSnapshot().catch(() => null),
  ]);
  const places = toPreviewPlaces([{ name: notice.title, address: notice.address }], geocoded);
  if (!places) return { places: null, href: undefined };
  const key = mapNoticeKey(
    { catalog: catalog?.notices ?? [], facts: [], locations: [], snapshot, geocoded, now },
    { applyhomeId: notice.id },
  );
  return { places, href: key ? `/housing/map?notice=${encodeURIComponent(key)}` : undefined };
}

async function SaleListReturn({ searchParams }: Pick<Props, 'searchParams'>) {
  const query = await searchParams;
  const params = saleSearchParams({
    get: (key) => (typeof query[key] === 'string' ? query[key] : null),
  });
  return <SaleListLink href={params.size ? `/housing/sales?${params}` : '/housing/sales'} />;
}

function SaleListLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="hub-source-link inline-flex min-h-11 items-center gap-2 text-sm font-semibold"
    >
      <ArrowLeft size={16} aria-hidden="true" /> 분양 공고 목록
    </Link>
  );
}

/** 지역 표시에만 쓴다. 신청 자격을 판정하지 않는다. */
async function RegionMarks({ notice }: { notice: SaleNotice }) {
  const account = await getCurrentAccount();
  const household = account ? await getHouseholdProfile(account.id).catch(() => null) : null;
  const marks = saleRegionMarks(household, [notice.region]);
  if (!marks.length) return null;
  return (
    <div className="space-y-2">
      <p className="flex flex-wrap gap-1.5">
        {marks.map((mark) => (
          <Badge key={mark} tone="accent">
            {mark}
          </Badge>
        ))}
      </p>
      {marks.includes(SaleRegionMark.RESIDENCE) && (
        <p className="text-hub-muted text-sm">우선공급 대상인지는 공고문에서 확인해 주세요.</p>
      )}
    </div>
  );
}

async function requestTime() {
  await connection();
  return Date.now();
}
