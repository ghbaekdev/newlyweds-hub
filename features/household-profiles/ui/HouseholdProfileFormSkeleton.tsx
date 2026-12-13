import Skeleton from '@/shared/ui/Skeleton';

/** HouseholdProfileForm의 진행 표시, 질문, 하단 버튼 모양 */
export default function HouseholdProfileFormSkeleton() {
  return (
    <div className="mt-4">
      <p role="status" className="sr-only">
        저장한 조건을 불러오는 중이에요.
      </p>
      <div aria-hidden="true" className="grid gap-5">
        <div className="grid gap-3">
          <div className="flex min-h-11 items-center justify-end">
            <Skeleton className="bg-hub-soft h-4 w-24" />
          </div>
          <div className="flex items-center gap-3">
            <div className="bg-hub-line h-1 flex-1 rounded-full" />
            <Skeleton className="bg-hub-soft h-4 w-10" />
          </div>
        </div>
        <div className="grid gap-5">
          <Skeleton className="h-9 w-3/4" />
          <Skeleton className="bg-hub-soft h-4 w-full" />
          <div className="grid gap-2">
            <Skeleton className="h-5 w-32" />
            {[0, 1, 2].map((option) => (
              <Skeleton key={option} className="bg-hub-soft h-12 w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className="border-hub-line flex items-center gap-3 border-t pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Skeleton className="bg-hub-soft h-12 w-20 shrink-0 rounded-xl" />
          <Skeleton className="h-12 flex-1 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
