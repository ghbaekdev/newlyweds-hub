import { Bookmark } from 'lucide-react';
import Link from 'next/link';

import SaveAccountProfileForm from '@/features/account-profiles/ui/SaveAccountProfileForm';
import SaveNoticeButton from '@/features/saved-housing-notices/ui/SaveNoticeButton';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';
import type { SavedHousingNotice } from '@/entities/saved-housing-notices/model/types';

import Button from '@/shared/ui/Button';
import PageHeading from '@/shared/ui/PageHeading';

import MyPageTabs from './MyPageTabs';

type MyPageViewProps = {
  conditionsHref?: string;
  saved?: (SavedHousingNotice & { status: string; hasDetail: boolean })[];
  displayName: string | null | undefined;
  household: HouseholdProfile | null | undefined;
};

export default function MyPageView({
  displayName,
  household,
  saved,
  conditionsHref,
}: MyPageViewProps) {
  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content max-w-4xl">
        <PageHeading
          title="마이페이지"
          description="가구 조건과 희망 지역을 관리하고 저장한 공고를 확인하세요."
        />
        <MyPageTabs
          savedCount={saved?.length}
          account={
            <>
              <section className="hub-panel p-4 sm:p-6">
                <h2 className="text-lg font-semibold">내 정보</h2>
                <dl className="mt-3 flex gap-4 text-sm">
                  <dt className="text-hub-muted">연결된 로그인 수단</dt>
                  <dd className="font-semibold">카카오</dd>
                </dl>
                <div className="mt-5">
                  {displayName === undefined ? (
                    <p role="status" className="text-hub-muted text-sm">
                      표시 이름을 불러오지 못했어요. 새로고침해 주세요.
                    </p>
                  ) : (
                    <SaveAccountProfileForm displayName={displayName} />
                  )}
                </div>
              </section>
              <section id="household-conditions" className="hub-panel scroll-mt-6 p-4 sm:p-6">
                <h2 className="text-lg font-semibold">내 조건</h2>
                <div className="mt-4">
                  {household === undefined ? (
                    <p role="status" className="text-hub-muted text-sm">
                      가구 조건을 불러오지 못했어요. 새로고침해 주세요.
                    </p>
                  ) : (
                    <>
                      <p className="text-hub-muted mb-3 text-sm">
                        {household
                          ? household.desired_regions
                              .map((region) => region.replace('|', ' '))
                              .join(', ') || '저장한 희망 지역이 없어요.'
                          : '희망 지역과 가구 조건을 입력해 맞춤 공고를 찾아보세요.'}
                      </p>
                      <Button
                        asChild
                        variant="primary"
                        className="inline-flex min-h-11 items-center rounded-lg px-4 font-semibold"
                      >
                        <Link href={conditionsHref ?? '/my-page/conditions'}>
                          {household ? '내 조건 수정' : '내 조건 입력'}
                        </Link>
                      </Button>
                    </>
                  )}
                </div>
              </section>
              <section className="hub-panel p-4 sm:p-6">
                <h2 className="text-lg font-semibold">계정 관리</h2>
                <form method="post" action="/auth/sign-out" className="mt-4">
                  <Button
                    type="submit"
                    className="border-hub-line hover:bg-hub-soft min-h-11 cursor-pointer rounded-md border px-4 text-sm font-semibold"
                  >
                    로그아웃
                  </Button>
                </form>
              </section>
            </>
          }
          savedNotices={
            <section className="hub-panel p-4 sm:p-6">
              {saved === undefined ? (
                <p role="status">관심 공고를 불러오지 못했어요.</p>
              ) : saved.length === 0 ? (
                <div className="grid justify-items-center gap-2 py-9 text-center">
                  <Bookmark size={22} aria-hidden="true" className="text-hub-accent" />
                  <h2 className="text-base font-semibold">저장한 공고가 없어요</h2>
                  <Link
                    href="/housing"
                    className="text-hub-accent mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                  >
                    주택 공고 둘러보기
                  </Link>
                </div>
              ) : (
                <ul className="divide-hub-line divide-y">
                  {saved.map((notice) => {
                    return (
                      <li
                        key={notice.notice_slug}
                        className="flex items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 space-y-1">
                          {notice.hasDetail ? (
                            <Link
                              className="font-semibold underline"
                              href={`/housing/${notice.notice_slug}`}
                            >
                              {notice.title}
                            </Link>
                          ) : (
                            <p className="font-semibold">{notice.title}</p>
                          )}
                          <p className="text-hub-muted text-sm">
                            공공{notice.kind} · {notice.location} · {notice.status}
                          </p>
                        </div>
                        <SaveNoticeButton slug={notice.notice_slug} saved signedIn compact />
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
