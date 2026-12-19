import HousingKindTabs from '@/widgets/housing-navigation/ui/HousingKindTabs';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

import LoadingSkeleton from '@/shared/ui/LoadingSkeleton';
import PageLoading from '@/shared/ui/PageLoading';

import { housingNoticesDescription } from './HousingNoticesView';

export default function HousingNoticesLoading() {
  return (
    <PageLoading
      title="주택 공고"
      description={housingNoticesDescription}
      label="임대 공고 목록을 불러오는 중이에요."
      aside={<HousingKindTabs current={MyhomeKind.RENT} />}
    >
      <LoadingSkeleton variant="catalog" filters={4} actions />
    </PageLoading>
  );
}
