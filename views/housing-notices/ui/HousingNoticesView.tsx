import type { ComponentProps } from 'react';

import HousingKindTabs from '@/widgets/housing-navigation/ui/HousingKindTabs';

import HousingNoticeList from '@/features/housing-filters/ui/HousingNoticeList';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

import PageHeading from '@/shared/ui/PageHeading';

export const housingNoticesDescription =
  '서울·경기·인천에서 접수 중이거나 접수 예정인 임대 공고예요.';

type Props = ComponentProps<typeof HousingNoticeList> & { fetchedAt: string };

export default function HousingNoticesView({ fetchedAt, ...list }: Props) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <PageHeading title="주택 공고" description={housingNoticesDescription}>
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
        <HousingKindTabs current={MyhomeKind.RENT} />
        <HousingNoticeList {...list} />
      </div>
    </main>
  );
}
