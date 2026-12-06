import Link from 'next/link';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import HousingBudgetForm from '@/features/housing-filters/ui/HousingBudgetForm';
import HousingNoticeList from '@/features/housing-filters/ui/HousingNoticeList';

import type { HousingBudget } from '@/entities/housing-notices/lib/matchHousingRoutes';
import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';

import PageHeading from '@/shared/ui/PageHeading';

type Props = {
  personalized?: MyhomeNoticeSummary[];
  savedSlugs?: string[];
  signedIn?: boolean;
  desiredRegions?: string[];
  profileUnavailable?: boolean;
  profilePath?: string;
  notices: MyhomeNoticeSummary[];
  fetchedAt?: string;
  budget?: HousingBudget;
  effectiveBudget?: HousingBudget;
  query?: string;
  invalidBudget?: boolean;
};

export default function HousingNoticesView({
  notices,
  fetchedAt,
  savedSlugs,
  signedIn,
  personalized,
  desiredRegions = [],
  profileUnavailable = false,
  profilePath = '/my-page/conditions?from=housing',
  budget,
  effectiveBudget,
  query,
  invalidBudget,
}: Props) {
  const hasAccountState = signedIn !== undefined;
  const setupNeeded = personalized === undefined;

  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <PageHeading title="주택 공고">
          {fetchedAt && (
            <p className="text-hub-muted flex items-center gap-1.5 text-sm">
              업데이트
              <time dateTime={fetchedAt}>
                {new Intl.DateTimeFormat('ko-KR', {
                  dateStyle: 'medium',
                  timeZone: 'Asia/Seoul',
                }).format(new Date(fetchedAt))}
              </time>
            </p>
          )}
        </PageHeading>
        <HousingNoticeList
          key={JSON.stringify([hasAccountState, Boolean(personalized), desiredRegions])}
          notices={notices}
          personalized={personalized}
          savedSlugs={savedSlugs}
          signedIn={signedIn}
          desiredRegions={desiredRegions}
          budget={effectiveBudget}
          query={query}
          budgetControl={
            personalized !== undefined && (
              <HousingBudgetForm budget={budget} invalid={invalidBudget} />
            )
          }
          conditionSetup={
            profileUnavailable ? (
              <p id="my-conditions" role="status" className="text-hub-muted text-sm">
                저장한 내 조건을 불러오지 못했어요. 새로고침해 주세요.
              </p>
            ) : hasAccountState && setupNeeded ? (
              <Link
                id="my-conditions"
                href={signedIn ? profilePath : loginPath(profilePath)}
                className="hub-source-link inline-flex min-h-11 scroll-mt-4 items-center text-sm font-semibold"
              >
                {signedIn ? '내 조건 입력' : '로그인하고 내 조건 입력'}
              </Link>
            ) : undefined
          }
        />
      </div>
    </main>
  );
}
