import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { Suspense } from 'react';

import SaleNoticeView from '@/views/sale-notices/ui/SaleNoticeView';

import LocationPreview from '@/widgets/housing-map-panels/ui/LocationPreview';

import { toPreviewPlaces } from '@/features/housing-map/lib/toPreviewPlaces';
import { APPLYHOME_KEY_PREFIX } from '@/features/housing-map/model/types';
import { saleSearchParams } from '@/features/sale-filters/lib/saleSearchParams';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';
import { getGeocodedAddresses } from '@/entities/geocoded-addresses/api/getGeocodedAddresses';
import { getHouseholdProfile } from '@/entities/household-profiles/api/getHouseholdProfile';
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
      locationPreview={
        <Suspense fallback={<p>{notice.address}</p>}>
          <SaleLocation notice={notice} />
        </Suspense>
      }
    />
  );
}

/** 좌표를 찾지 못했거나 주소 사전을 읽지 못하면 주소만 보여준다. */
async function SaleLocation({ notice }: { notice: SaleNotice }) {
  const places = toPreviewPlaces(
    [{ name: notice.title, address: notice.address }],
    await getGeocodedAddresses().catch(() => []),
  );
  if (!places) return <p>{notice.address}</p>;
  return (
    <LocationPreview
      places={places}
      mapHref={`/housing/map?notice=${APPLYHOME_KEY_PREFIX}${encodeURIComponent(notice.id)}`}
      appKey={process.env.KAKAO_JAVASCRIPT_KEY}
    />
  );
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
