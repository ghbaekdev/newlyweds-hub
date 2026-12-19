import Skeleton from '@/shared/ui/Skeleton';

type Props = { label: string };

/** WithdrawalView·WithdrawalStatusView의 가운데 카드 모양 */
export default function WithdrawalLoading({ label }: Props) {
  return (
    <main className="hub-page" aria-busy="true">
      <div className="hub-container hub-page-content">
        <section className="hub-card hub-card-body mx-auto max-w-xl">
          <p role="status" className="sr-only">
            {label}
          </p>
          <div aria-hidden="true">
            <Skeleton className="bg-hub-soft size-12 rounded-2xl" />
            <Skeleton className="mt-5 h-8 w-32" />
            <div className="mt-3 grid gap-2">
              <Skeleton className="bg-hub-soft h-4 w-full" />
              <Skeleton className="bg-hub-soft h-4 w-full" />
              <Skeleton className="bg-hub-soft h-4 w-2/3" />
            </div>
            <Skeleton className="mt-6 h-13 rounded-[0.875rem]" />
          </div>
        </section>
      </div>
    </main>
  );
}
