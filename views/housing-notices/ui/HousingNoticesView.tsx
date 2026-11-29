import Link from 'next/link';

import { loginPath } from '@/features/account-sessions/lib/loginPath';
import HousingNoticeList from '@/features/housing-filters/ui/HousingNoticeList';

import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';

import Button from '@/shared/ui/Button';

type Props = {
  personalized?: MyhomeNoticeSummary[];
  savedSlugs?: string[];
  signedIn?: boolean;
  desiredRegions?: string[];
  hasHouseholdConditions?: boolean;
  profileUnavailable?: boolean;
  notices: MyhomeNoticeSummary[];
  fetchedAt?: string;
};

export default function HousingNoticesView({
  notices,
  fetchedAt,
  savedSlugs,
  signedIn,
  personalized,
  desiredRegions = [],
  hasHouseholdConditions = false,
  profileUnavailable = false,
}: Props) {
  const hasAccountState = signedIn !== undefined;
  const setupNeeded = !hasHouseholdConditions || desiredRegions.length === 0;
  const profilePath = '/my-page#household-conditions';

  return (
    <main className="hub-page">
      <div className="hub-container pt-8 pb-14 sm:pt-10">
        <header className="mb-5 sm:mb-7">
          <h1 className="text-4xl font-bold tracking-[-0.055em] sm:text-5xl">마이홈 주택 공고</h1>
          <p className="text-hub-muted mt-2">
            공공임대와 공공분양의 접수 일정 및 공급기관 원문을 확인하세요.
          </p>
          {fetchedAt && (
            <p className="text-hub-muted mt-2 text-sm">
              수집 일자{' '}
              {new Intl.DateTimeFormat('ko-KR', {
                dateStyle: 'medium',
                timeZone: 'Asia/Seoul',
              }).format(new Date(fetchedAt))}
            </p>
          )}
        </header>
        {hasAccountState && !profileUnavailable && setupNeeded && (
          <section
            aria-labelledby="housing-setup"
            className="border-hub-line mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4 sm:mb-7 sm:px-5"
          >
            <div>
              <h2 id="housing-setup" className="font-bold">
                {hasHouseholdConditions
                  ? '관심 있는 공급 지역을 추가해 보세요'
                  : '우리 가구에 맞는 공고를 찾아보세요'}
              </h2>
              <p className="text-hub-muted mt-1 text-sm">
                {hasHouseholdConditions
                  ? '희망 지역을 저장하면 공고 목록을 열 때 자동으로 적용돼요.'
                  : '희망 지역과 가구 조건을 저장하면 다음 검색부터 자동으로 적용돼요.'}
              </p>
            </div>
            <Button
              asChild
              variant="primary"
              className="inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold"
            >
              <Link href={signedIn ? profilePath : loginPath(profilePath)}>
                {hasHouseholdConditions
                  ? '희망 지역 등록'
                  : signedIn
                    ? '가구 조건 등록'
                    : '로그인하고 조건 등록'}
              </Link>
            </Button>
          </section>
        )}
        {profileUnavailable && (
          <p role="status" className="text-hub-muted mb-5 text-sm">
            저장한 가구 조건을 불러오지 못했어요. 새로고침해 주세요.
          </p>
        )}
        <HousingNoticeList
          key={JSON.stringify([hasAccountState, hasHouseholdConditions, desiredRegions])}
          notices={notices}
          personalized={personalized}
          savedSlugs={savedSlugs}
          signedIn={signedIn}
          desiredRegions={desiredRegions}
          hasHouseholdConditions={hasHouseholdConditions}
        />
      </div>
    </main>
  );
}
