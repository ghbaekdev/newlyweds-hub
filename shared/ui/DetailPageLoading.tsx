import Skeleton from './Skeleton';

type Props = {
  label: string;
  /** 넓은 화면에서 왼쪽 목차 열이 있는지 */
  toc?: boolean;
};

/** 공고 상세(HousingNoticeHeader + 본문 섹션) 모양. toc면 hub-detail, 아니면 hub-reading 폭이다. */
export default function DetailPageLoading({ label, toc = true }: Props) {
  return (
    <main className="hub-page" aria-busy="true">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden="true" className={`${toc ? 'hub-detail' : 'hub-reading'} hub-page-content`}>
        {toc && (
          <div className="hidden self-start lg:block">
            <div className="flex min-h-11 items-center pl-4">
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="border-hub-line grid gap-3 border-l py-3 pl-3.5">
              {['w-20', 'w-24', 'w-16', 'w-24', 'w-20', 'w-28'].map((width, index) => (
                <Skeleton key={index} className={`bg-hub-soft h-4 ${width}`} />
              ))}
            </div>
          </div>
        )}
        <div className="min-w-0">
          <div className="mb-8 sm:mb-10">
            <div className="mb-5 flex min-h-11 items-center sm:mb-7">
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="bg-hub-soft mb-2 h-4 w-64 max-w-full" />
            <div className="grid gap-2">
              <Skeleton className="h-8 w-full sm:h-10" />
              <Skeleton className="h-8 w-4/5 sm:h-10 sm:w-2/3" />
              {/* 좁은 화면에서는 제목이 대개 세 줄이다. */}
              <Skeleton className="h-8 w-1/2 sm:hidden" />
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Skeleton className="h-11 w-32 rounded-md" />
              <Skeleton className="bg-hub-soft h-11 w-36 rounded-md" />
            </div>
            <div className="mt-5 grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-2">
              <Skeleton className="bg-hub-soft h-5 w-16" />
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="bg-hub-soft h-5 w-16" />
              <Skeleton className="h-5 w-56 max-w-full" />
            </div>
          </div>
          <div className="space-y-8">
            {[3, 4].map((lines, section) => (
              <div key={section} className="border-hub-line border-t pt-6">
                <Skeleton className="h-7 w-40" />
                <div className="mt-4 grid gap-2.5">
                  {Array.from({ length: lines }, (_, index) => (
                    <Skeleton
                      key={index}
                      className={`bg-hub-soft h-4 ${index === lines - 1 ? 'w-2/3' : 'w-full'}`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
