import Skeleton from '@/shared/ui/Skeleton';

import { myPageTitle } from './MyPageView';

/** MyPageView의 제목, 탭, 내 조건 탭 모양 */
export default function MyPageLoading() {
  return (
    <main className="hub-page" aria-busy="true">
      <div className="hub-reading hub-page-content">
        <h1 className="hub-page-heading">{myPageTitle}</h1>
        <p role="status" className="sr-only">
          계정 정보를 불러오는 중이에요.
        </p>
        <div aria-hidden="true">
          <div className="mt-3 flex items-center gap-2.5">
            <Skeleton className="size-7 rounded-lg" />
            <Skeleton className="bg-hub-soft h-4 w-44" />
          </div>
          <div className="border-hub-line -mx-5 mt-6 flex gap-1 border-b px-5 sm:mx-0 sm:px-0">
            <span className="border-hub-ink -mb-px flex min-h-12 items-center border-b-2 px-2.5 font-semibold">
              내 조건
            </span>
            <span className="text-hub-muted flex min-h-12 items-center px-2.5 font-semibold">
              관심 공고
            </span>
            <span className="text-hub-muted flex min-h-12 items-center px-2.5 font-semibold">
              알림
            </span>
          </div>
          <div className="mt-6 grid gap-7">
            <div className="bg-hub-filter-blue-surface grid gap-3 rounded-2xl p-5">
              <Skeleton className="h-4 w-24 bg-white/70" />
              <Skeleton className="h-6 w-3/4 bg-white/70" />
              <div className="h-1.5 rounded-full bg-white" />
              <Skeleton className="bg-primary/30 h-12 rounded-xl" />
            </div>
            {[2, 3].map((rows) => (
              <div key={rows}>
                <Skeleton className="bg-hub-soft mb-3 h-4 w-20" />
                {Array.from({ length: rows }, (_, row) => (
                  <div
                    key={row}
                    className="border-hub-line grid gap-1.5 border-b py-3 last:border-0"
                  >
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="bg-hub-soft h-4 w-48 max-w-full" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
