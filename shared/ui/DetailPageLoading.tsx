import Skeleton from './Skeleton';

type Props = {
  label: string;
  /** 넓은 화면에서 왼쪽 목차 열이 있는지 */
  toc?: boolean;
};

/** 공고 상세(HousingNoticeHeader + 본문 카드) 모양. toc면 hub-detail, 아니면 hub-reading 폭이다. */
export default function DetailPageLoading({ label, toc = true }: Props) {
  return (
    <main className="hub-page" aria-busy="true">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div
        aria-hidden="true"
        className={`${toc ? 'hub-detail' : 'hub-reading'} hub-page-content sm:pt-6`}
      >
        <div className="mb-1 flex min-h-11 items-center px-1 lg:col-span-2 lg:-mb-2">
          <Skeleton className="h-4 w-24" />
        </div>
        {toc && (
          <div className="hidden self-start rounded-3xl bg-white p-3 lg:block">
            <div className="flex min-h-11 items-center px-3">
              <Skeleton className="h-4 w-16" />
            </div>
            <div className="grid gap-5 px-3 py-3">
              {['w-20', 'w-24', 'w-16', 'w-24', 'w-20', 'w-28'].map((width, index) => (
                <Skeleton key={index} className={`bg-hub-soft h-4 ${width}`} />
              ))}
            </div>
          </div>
        )}
        <div className="grid min-w-0 gap-3 sm:gap-4">
          <div className="hub-card hub-card-body">
            <Skeleton className="bg-hub-soft mb-3 h-5 w-64 max-w-full" />
            <div className="grid gap-2">
              <Skeleton className="h-8 w-full sm:h-10" />
              <Skeleton className="h-8 w-4/5 sm:h-10 sm:w-2/3" />
            </div>
            <Skeleton className="bg-hub-soft mt-5 h-24 w-full rounded-2xl" />
            <div className="mt-4 grid gap-2 sm:flex">
              <Skeleton className="h-13 rounded-[0.875rem] sm:w-40" />
              <Skeleton className="bg-hub-soft h-13 rounded-[0.875rem] sm:w-40" />
            </div>
          </div>
          {[3, 4].map((lines, section) => (
            <div key={section} className="hub-card hub-card-body">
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
    </main>
  );
}
