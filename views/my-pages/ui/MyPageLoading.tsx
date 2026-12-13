import PageLoading from '@/shared/ui/PageLoading';
import Skeleton from '@/shared/ui/Skeleton';

import { myPageDescription } from './MyPageView';

/** MyPageView의 탭과 내 정보 탭 모양 */
export default function MyPageLoading() {
  return (
    <PageLoading
      title="마이페이지"
      description={myPageDescription}
      width="reading"
      label="계정 정보를 불러오는 중이에요."
    >
      <div aria-hidden="true" className="mt-5">
        <div className="border-hub-line flex gap-2 border-b">
          <span className="border-hub-accent text-hub-accent flex min-h-12 items-center border-b-2 px-3 text-sm font-semibold">
            내 정보
          </span>
          <span className="text-hub-muted flex min-h-12 items-center px-3 text-sm font-semibold">
            관심 공고
          </span>
        </div>
        <div className="mt-6 space-y-8">
          <div className="py-2">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="bg-hub-soft mt-3 h-5 w-48" />
            <Skeleton className="mt-5 h-5 w-32" />
            <Skeleton className="mt-2 h-11 w-full rounded-md" />
            <Skeleton className="mt-4 h-11 w-32 rounded-md" />
          </div>
          <div className="border-hub-line border-t pt-6">
            <Skeleton className="h-7 w-20" />
            <Skeleton className="bg-hub-filter-blue-surface mt-3 h-11 w-36 rounded-md" />
            {[0, 1].map((group) => (
              <div key={group} className="border-hub-line mt-6 border-t pt-4">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="bg-hub-soft mt-3 h-4 w-28" />
                <Skeleton className="bg-hub-soft mt-2 h-4 w-56 max-w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageLoading>
  );
}
