import HousingKindTabs from '@/widgets/housing-navigation/ui/HousingKindTabs';

import HousingNoticeList from '@/features/housing-filters/ui/HousingNoticeList';
import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import type { HousingNoticeSummary } from '@/entities/housing-notices/model/housingNotice';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import PageHeading from '@/shared/ui/PageHeading';

export const housingNoticesDescription =
  '서울·경기·인천에서 접수 중이거나 접수 예정인 임대 공고예요.';

type Props = {
  notices: HousingNoticeSummary[];
  fetchedAt: string;
  signedIn: boolean;
  /** 저장한 조건으로 판정한 결과가 공고에 붙어 있는지 */
  hasConditions: boolean;
  conditionsFailed: boolean;
  /** 관심 공고를 불러오지 못했으면 undefined. 그때는 저장 버튼을 그리지 않는다. */
  savedSlugs?: string[];
};

export default function HousingNoticesView({
  notices,
  fetchedAt,
  signedIn,
  hasConditions,
  conditionsFailed,
  savedSlugs,
}: Props) {
  const actions =
    savedSlugs &&
    Object.fromEntries(
      notices.map(({ slug }) => [
        slug,
        <SaveNoticeButton
          key={slug}
          slug={slug}
          compact
          saved={savedSlugs.includes(slug)}
          signedIn={signedIn}
        />,
      ]),
    );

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
        <HousingNoticeList
          notices={notices}
          signedIn={signedIn}
          hasConditions={hasConditions}
          conditionsFailed={conditionsFailed}
          actions={actions}
        />
      </div>
    </main>
  );
}
