import PageHeading from '@/shared/ui/PageHeading';
import Skeleton from '@/shared/ui/Skeleton';

const days = Array.from({ length: 35 }, (_, index) => index);
const rows = Array.from({ length: 5 }, (_, index) => index);

export default function NoticeCalendarLoading() {
  return (
    <main className="hub-page" aria-busy="true">
      <div className="hub-container hub-page-content">
        <PageHeading title="공고 캘린더" description="임대·분양 공고의 접수 일정을 날짜로 봐요." />
        <div className="grid min-w-0 gap-5 sm:gap-6">
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <Skeleton className="h-11 w-40 rounded-lg" />
            <Skeleton className="h-11 w-16 rounded-[7px]" />
            <Skeleton className="h-11 w-28 rounded-[7px]" />
            <Skeleton className="h-11 w-40 rounded-[7px]" />
          </div>
          <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_21.5rem] lg:gap-10">
            <div className="min-w-0">
              <div className="mb-1 flex h-11 items-center">
                <Skeleton className="h-6 w-32" />
              </div>
              <div className="border-hub-line grid grid-cols-7 overflow-hidden rounded-lg border">
                <div className="bg-hub-filter-surface col-span-7 h-7 sm:h-8" />
                {days.map((day) => (
                  <div
                    key={day}
                    className="border-hub-line flex min-h-14 flex-col items-center gap-2 border-t border-l py-1 nth-[7n+2]:border-l-0 sm:min-h-33 sm:items-start sm:px-1.5 sm:pt-1.5 sm:pb-2"
                  >
                    <Skeleton className="size-7 rounded-full" />
                    <Skeleton className="h-3 w-5 sm:w-3/4" />
                  </div>
                ))}
              </div>
            </div>
            <div className="grid min-w-0 content-start gap-5 lg:mt-2">
              <Skeleton className="h-7 w-40" />
              {rows.map((row) => (
                <div key={row} className="grid gap-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <p role="status" className="sr-only">
          공고 일정을 불러오는 중이에요.
        </p>
      </div>
    </main>
  );
}
