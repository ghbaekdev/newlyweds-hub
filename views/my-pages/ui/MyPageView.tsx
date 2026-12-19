import Link from 'next/link';
import type { ReactNode } from 'react';

import AppliedConditionGroups from '@/widgets/household-conditions/ui/AppliedConditionGroups';

import SignOutButton from '@/features/push-alerts/ui/SignOutButton';
import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import { AuthProvider, AuthProviderLabel } from '@/entities/accounts/model/types';
import type { HouseholdProfile } from '@/entities/household-profiles/model/types';
import { ApplicationStatus } from '@/entities/housing-notices/model/applicationStatus';
import { SaleStatus } from '@/entities/sale-notices/model/types';
import type { SavedNoticeRow } from '@/entities/saved-housing-notices/model/savedNoticeRow';

import { cn } from '@/shared/lib/cn';
import Badge from '@/shared/ui/Badge';
import KakaoSymbol from '@/shared/ui/KakaoSymbol';
import NaverSymbol from '@/shared/ui/NaverSymbol';

import MyPageTabs from './MyPageTabs';

export const myPageTitle = '마이페이지';

type MyPageViewProps = {
  provider: AuthProvider;
  draftVersion?: string | null;
  saved?: SavedNoticeRow[];
  household: HouseholdProfile | null | undefined;
  /** 알림 탭의 내용 */
  alerts: ReactNode;
  /** 캘린더 연결 탭의 내용 */
  calendar: ReactNode;
};

const menuRowClass =
  'hover:bg-hub-card-hover focus-visible:outline-ring -mx-2 flex min-h-12 w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-xl px-2 text-left font-semibold focus-visible:outline-2';

export default function MyPageView({
  provider,
  household,
  saved,
  draftVersion,
  alerts,
  calendar,
}: MyPageViewProps) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <h1 className="hub-page-heading px-1">{myPageTitle}</h1>
        <p className="text-hub-muted mt-2 flex items-center gap-2.5 px-1 text-sm sm:text-[0.9375rem]">
          {provider === AuthProvider.NAVER ? (
            <span className="grid size-7 place-items-center rounded-lg bg-[#03c75a] text-white">
              <NaverSymbol className="size-3.5" />
            </span>
          ) : (
            <span className="grid size-7 place-items-center rounded-lg bg-[#fee500] text-black/85">
              <KakaoSymbol />
            </span>
          )}
          {AuthProviderLabel[provider]} 계정으로 로그인했어요
        </p>
        <MyPageTabs
          savedCount={saved?.length}
          alerts={alerts}
          calendar={calendar}
          account={
            <>
              <AppliedConditionGroups household={household} draftVersion={draftVersion} />
              <section
                aria-labelledby="account-menu"
                className="hub-card px-5 py-4 sm:px-7 sm:py-5 lg:col-start-1"
              >
                <h2 id="account-menu" className="text-hub-subtle mb-1 text-sm font-semibold">
                  계정
                </h2>
                <ul>
                  <li>
                    <SignOutButton className={menuRowClass} />
                  </li>
                </ul>
              </section>
            </>
          }
          savedNotices={
            <section aria-label="관심 공고" className="hub-card px-5 py-2 sm:p-3">
              {saved === undefined ? (
                <p role="status" className="py-6 sm:px-5">
                  관심 공고를 불러오지 못했어요.
                </p>
              ) : saved.length === 0 ? (
                <div className="grid justify-items-center gap-2 py-12 text-center">
                  <h2 className="text-base font-semibold">저장한 공고가 없어요</h2>
                  <p className="text-hub-muted text-sm">
                    공고 화면에서 책갈피를 누르면 여기에 모여요.
                  </p>
                  <Link
                    href="/housing"
                    className="bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover mt-3 inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold"
                  >
                    주택 공고 둘러보기
                  </Link>
                </div>
              ) : (
                <ul className="hub-results">
                  {saved.map((notice) => {
                    const closed =
                      notice.status === ApplicationStatus.CLOSED ||
                      notice.status === SaleStatus.CLOSED;
                    const officialUrl =
                      notice.official_url &&
                      URL.canParse(notice.official_url) &&
                      new URL(notice.official_url).protocol === 'https:'
                        ? notice.official_url
                        : undefined;
                    return (
                      <li
                        key={notice.notice_slug}
                        className="hub-card-row relative grid grid-cols-[1fr_auto] gap-2"
                      >
                        <div className="min-w-0">
                          <p className="flex flex-wrap gap-1.5">
                            <Badge
                              tone={notice.status === ApplicationStatus.OPEN ? 'blue' : 'neutral'}
                            >
                              {notice.status}
                            </Badge>
                            <Badge>{notice.kindLabel}</Badge>
                            {notice.correction && <Badge>{notice.correction}</Badge>}
                          </p>
                          <h2
                            className={cn(
                              'mt-2 leading-snug font-semibold',
                              closed && 'text-hub-muted',
                            )}
                          >
                            {notice.detailHref ? (
                              // 카드 전체를 누를 수 있게 링크 영역을 li 크기로 넓힌다.
                              <Link
                                href={notice.detailHref}
                                className="focus-visible:outline-ring rounded-sm after:absolute after:inset-0 focus-visible:outline-2"
                              >
                                {notice.title}
                              </Link>
                            ) : (
                              notice.title
                            )}
                          </h2>
                          <p className="text-hub-muted mt-1 text-sm">{notice.location}</p>
                          {notice.changed && (
                            <p className="text-hub-urgent-ink mt-2 text-sm font-medium">
                              저장한 뒤 공고문이 바뀌었어요
                            </p>
                          )}
                          {/* 상세 화면이 없는 공고만 원문으로 바로 보낸다. */}
                          {!notice.detailHref && officialUrl && (
                            <a
                              className="hub-source-link mt-2 inline-flex min-h-11 items-center text-sm"
                              href={officialUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              공식 공고 보기
                            </a>
                          )}
                        </div>
                        <div className="text-hub-accent relative z-10">
                          <SaveNoticeButton slug={notice.notice_slug} saved signedIn compact />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          }
        />
      </div>
    </main>
  );
}
