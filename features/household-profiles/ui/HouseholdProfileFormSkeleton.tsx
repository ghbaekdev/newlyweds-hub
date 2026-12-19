import Skeleton from '@/shared/ui/Skeleton';

/** HouseholdProfileForm의 머리줄, 질문, 하단 고정 버튼 모양 */
export default function HouseholdProfileFormSkeleton() {
  return (
    <div className="flex flex-1 flex-col">
      <p role="status" className="sr-only">
        저장한 조건을 불러오는 중이에요.
      </p>
      <div aria-hidden="true" className="flex flex-1 flex-col gap-6">
        <div className="-mx-4">
          <div className="flex h-14 items-center justify-between px-2">
            <Skeleton className="ml-2.5 size-6 rounded-full" />
            <Skeleton className="mr-3 h-4 w-24" />
          </div>
          <div className="bg-hub-line h-1" />
        </div>
        <div className="grid gap-4 pt-2">
          <div className="grid gap-1.5 px-1">
            <Skeleton className="h-5 w-10" />
            <Skeleton className="h-9 w-3/4" />
          </div>
          <Skeleton className="mx-1 h-4 w-3/4" />
          <div className="hub-card grid gap-2 p-5 sm:p-7">
            <Skeleton className="h-5 w-32" />
            {[0, 1, 2].map((option) => (
              <Skeleton key={option} className="bg-hub-soft h-13 w-full rounded-xl" />
            ))}
          </div>
        </div>
        <div className="-mx-4 mt-auto flex items-center gap-2 rounded-t-[1.25rem] bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:mb-4 md:justify-end md:rounded-3xl md:px-8 md:py-4">
          <Skeleton className="bg-hub-soft h-13 w-20 shrink-0 rounded-[0.875rem]" />
          <Skeleton className="h-13 flex-1 rounded-[0.875rem] md:max-w-48" />
        </div>
      </div>
    </div>
  );
}
