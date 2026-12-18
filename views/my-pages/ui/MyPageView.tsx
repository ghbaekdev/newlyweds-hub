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
  'hover:bg-hub-row-hover focus-visible:outline-ring -mx-2 flex min-h-14 w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-lg px-2 text-left font-medium focus-visible:outline-2';
const chipClass = 'rounded-md px-2 py-0.5 text-xs font-medium';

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
      <div className="hub-reading hub-page-content">
        <h1 className="hub-page-heading">{myPageTitle}</h1>
        <p className="text-hub-muted mt-3 flex items-center gap-2.5 text-sm">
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
              <section id="household-conditions" className="scroll-mt-6">
                <h2 className="sr-only">내 조건</h2>
                <AppliedConditionGroups household={household} draftVersion={draftVersion} />
              </section>
              <section aria-labelledby="account-menu">
                <h2 id="account-menu" className="text-hub-muted mb-1 text-sm font-semibold">
                  계정
                </h2>
                <ul className="divide-hub-line divide-y">
                  <li>
                    <SignOutButton className={menuRowClass} />
                  </li>
                </ul>
              </section>
            </>
          }
          savedNotices={
            <section aria-label="관심 공고">
              {saved === undefined ? (
                <p role="status" className="py-6">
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
                <ul className="divide-hub-line divide-y">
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
                        className="relative grid grid-cols-[1fr_auto] gap-2 py-4"
                      >
                        <div className="min-w-0">
                          <p className="flex flex-wrap gap-1.5">
                            <span
                              className={cn(
                                chipClass,
                                notice.status === ApplicationStatus.OPEN
                                  ? 'bg-hub-filter-blue-surface text-hub-filter-blue'
                                  : 'bg-hub-soft text-hub-muted',
                              )}
                            >
                              {notice.status}
                            </span>
                            <span className={cn(chipClass, 'bg-hub-soft text-hub-muted')}>
                              {notice.kindLabel}
                            </span>
                            {notice.correction && (
                              <span className={cn(chipClass, 'bg-hub-soft text-hub-muted')}>
                                {notice.correction}
                              </span>
                            )}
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
                            <p className="text-hub-urgent mt-2 text-sm font-medium">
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
