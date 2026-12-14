import Skeleton from '@/shared/ui/Skeleton';

/** HouseholdProfileForm의 머리줄, 질문, 하단 고정 버튼 모양 */
export default function HouseholdProfileFormSkeleton() {
  return (
    <div className="flex flex-1 flex-col">
      <p role="status" className="sr-only">
        저장한 조건을 불러오는 중이에요.
      </p>
      <div aria-hidden="true" className="flex flex-1 flex-col gap-6">
        <div className="-mx-5">
          <div className="flex h-14 items-center justify-between px-2">
            <Skeleton className="bg-hub-soft ml-2.5 size-6 rounded-full" />
            <Skeleton className="bg-hub-soft mr-3 h-4 w-24" />
          </div>
          <div className="bg-hub-soft h-0.5" />
        </div>
        <div className="grid gap-5 pt-2">
          <div className="grid gap-1.5">
            <Skeleton className="bg-hub-soft h-5 w-10" />
            <Skeleton className="h-9 w-3/4" />
          </div>
          <Skeleton className="bg-hub-soft h-4 w-full" />
          <div className="grid gap-2">
            <Skeleton className="h-5 w-32" />
            {[0, 1, 2].map((option) => (
              <Skeleton key={option} className="bg-hub-soft h-12 w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className="border-hub-line -mx-5 mt-auto flex items-center gap-3 border-t px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Skeleton className="bg-hub-soft h-12 w-20 shrink-0 rounded-xl" />
          <Skeleton className="h-12 flex-1 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
