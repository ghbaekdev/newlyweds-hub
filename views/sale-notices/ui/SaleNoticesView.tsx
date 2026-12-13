import HousingKindTabs from '@/widgets/housing-navigation/ui/HousingKindTabs';

import SaleNoticeList from '@/features/sale-filters/ui/SaleNoticeList';

import { MyhomeKind } from '@/entities/housing-notices/model/types';
import type { SaleListItem } from '@/entities/sale-notices/model/types';

import PageHeading from '@/shared/ui/PageHeading';

export const saleNoticesDescription = '전국의 민영·공공분양·신혼희망타운 공고예요.';

type Props = {
  sales: SaleListItem[];
  fetchedAt: string;
  /** 청약홈 공고를 불러오지 못해 공급기관 공고만 있는지 */
  applyhomeMissing: boolean;
};

export default function SaleNoticesView({ sales, fetchedAt, applyhomeMissing }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <PageHeading title="주택 공고" description={saleNoticesDescription}>
          <p className="text-hub-muted flex items-center gap-1.5 text-sm">
            업데이트
            <time dateTime={fetchedAt}>
              {new Intl.DateTimeFormat('ko-KR', {
                dateStyle: 'medium',
                timeZone: 'Asia/Seoul',
              }).format(new Date(fetchedAt))}
            </time>
          </p>
        </PageHeading>
        <HousingKindTabs current={MyhomeKind.SALE} />
        {applyhomeMissing && (
          <p role="status" className="bg-hub-filter-surface mb-4 rounded-md px-4 py-3 text-sm">
            청약홈 공고를 불러오지 못했어요. 공급기관 공고만 보여드려요.
          </p>
        )}
        <SaleNoticeList sales={sales} />
      </div>
    </main>
  );
}
