import type { ReactNode } from 'react';

import HousingNoticeHeader from '@/widgets/housing-notice-headers/ui/HousingNoticeHeader';
import NoticeActionBar from '@/widgets/housing-notice-headers/ui/NoticeActionBar';
import { saleDetailToc } from '@/widgets/sale-notice-details/lib/saleDetailToc';
import SaleDetailSections, {
  formatSalePeriod,
} from '@/widgets/sale-notice-details/ui/SaleDetailSections';

import { formatManwon, newlywedSupply } from '@/entities/sale-notices/lib/formatSale';
import type { SaleNotice, SaleStatus } from '@/entities/sale-notices/model/types';

import { AdPlacement } from '@/shared/lib/adPlacements';
import AdSlot from '@/shared/ui/AdSlot';
import PageToc from '@/shared/ui/PageToc';

type Props = {
  notice: SaleNotice;
  status: SaleStatus;
  backLink: ReactNode;
  regionMarks: ReactNode;
  /** 주택 위치 미리보기. 좌표가 없으면 비워 둔다. */
  locationPreview?: ReactNode;
  /** 머리의 "지도에서 보기". 지도에 없는 공고면 비운다. */
  mapLink?: ReactNode;
  /** 머리의 "캘린더에서 보기". 캘린더에 없는 공고면 비운다. */
  calendarLink?: ReactNode;
  /** 머리의 "관심 공고" 저장 버튼. */
  saveControl?: ReactNode;
  shareControl: ReactNode;
  /** 좁은 화면의 하단 막대에 넣을, 아이콘만 있는 저장·공유 버튼 */
  barControls: ReactNode;
};

export default function SaleNoticeView({
  notice,
  status,
  backLink,
  regionMarks,
  locationPreview,
  mapLink,
  calendarLink,
  saveControl,
  shareControl,
  barControls,
}: Props) {
  const prices = notice.houseTypes.flatMap(({ topPriceManwon }) => topPriceManwon ?? []);
  const official = notice.url ? { url: notice.url, label: '청약홈 공고 보기' } : undefined;
  return (
    <main data-action-bar className="hub-page">
      <div className="hub-detail hub-page-content sm:pt-6">
        <div className="px-1 max-lg:mb-1 lg:col-span-2 lg:-mb-2">{backLink}</div>
        <PageToc title="공고 목차" items={saleDetailToc(notice, status)} />
        <article className="relative grid min-w-0 gap-3 sm:gap-4">
          <HousingNoticeHeader
            mapLink={mapLink}
            calendarLink={calendarLink}
            saveControl={saveControl}
            shareControl={shareControl}
            title={notice.title}
            status={status}
            metadata={[notice.kind, notice.location].join(' · ')}
            announceDate={notice.announceDate}
            period={formatSalePeriod(notice.application)}
            facts={[
              `${notice.totalUnits.toLocaleString('ko-KR')}세대`,
              ...(prices.length ? [`${formatManwon(Math.min(...prices))}부터`] : []),
              newlywedSupply(notice),
            ]}
            official={official}
          />
          <SaleDetailSections
            notice={notice}
            status={status}
            regionMarks={regionMarks}
            locationPreview={locationPreview}
          />
          <AdSlot placement={AdPlacement.DETAIL_BOTTOM} />
          {/* 본문을 읽는 동안 따라오게 본문 높이만큼의 칸 안에서 고정한다. */}
          <div className="absolute inset-y-0 left-full ml-10 hidden min-[90rem]:block">
            <AdSlot
              placement={AdPlacement.DETAIL_RAIL}
              className="[@media(min-height:42rem)]:sticky [@media(min-height:42rem)]:top-6"
            />
          </div>
        </article>
      </div>
      <NoticeActionBar controls={barControls} original={official} />
    </main>
  );
}
