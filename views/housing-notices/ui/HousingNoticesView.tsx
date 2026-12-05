import { CalendarDays, MapPin } from 'lucide-react';
import Link from 'next/link';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import HousingBudgetForm from '@/features/housing-filters/ui/HousingBudgetForm';
import HousingNoticeList from '@/features/housing-filters/ui/HousingNoticeList';

import type { HousingBudget } from '@/entities/housing-notices/lib/matchHousingRoutes';
import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';

import Button from '@/shared/ui/Button';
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
        <PageHeading
          title="주택 공고"
          description="공공임대·공공분양 모집 일정과 신청 조건을 확인하세요."
        >
          {fetchedAt && (
            <p className="text-hub-muted flex items-center gap-1.5 text-sm">
              <CalendarDays size={16} aria-hidden="true" className="shrink-0" />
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
        {hasAccountState && !profileUnavailable && setupNeeded && (
          <section
            id="my-conditions"
            aria-labelledby="housing-setup"
            className="bg-hub-soft mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:mb-8 sm:px-5"
          >
            <div className="flex min-w-0 items-start gap-3">
              <MapPin size={19} aria-hidden="true" className="text-hub-accent mt-0.5 shrink-0" />
              <div>
                <h2 id="housing-setup" className="font-bold">
                  내 조건으로 공고를 찾아보세요
                </h2>
                <p className="text-hub-muted mt-1 text-sm">
                  희망 지역, 임대 예산, 가구 조건을 저장하면 주택 공고에 적용할 수 있어요.
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="secondary"
              className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold"
            >
              <Link href={signedIn ? profilePath : loginPath(profilePath)}>
                {signedIn ? '내 조건 입력' : '로그인하고 내 조건 입력'}
              </Link>
            </Button>
          </section>
        )}
        {profileUnavailable && (
          <p id="my-conditions" role="status" className="text-hub-muted mb-5 text-sm">
            저장한 내 조건을 불러오지 못했어요. 새로고침해 주세요.
          </p>
        )}
        {personalized !== undefined && (
          <HousingBudgetForm budget={budget} invalid={invalidBudget} />
        )}
        <HousingNoticeList
          key={JSON.stringify([hasAccountState, Boolean(personalized), desiredRegions])}
          notices={notices}
          personalized={personalized}
          savedSlugs={savedSlugs}
          signedIn={signedIn}
          desiredRegions={desiredRegions}
          budget={effectiveBudget}
          query={query}
        />
      </div>
    </main>
  );
}
