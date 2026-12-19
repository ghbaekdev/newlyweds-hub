import Skeleton from '@/shared/ui/Skeleton';

const sections = [{ label: '주택 공고를 불러오는 중이에요.' }, { label: undefined }];
const rows = [0, 1, 2];

/** 공고 카드 두 장 자리 */
export default function HighlightsLoading() {
  return sections.map(({ label }, index) => (
    <div key={index} className="hub-card px-5 pt-5 pb-2 sm:px-8 sm:pt-6 sm:pb-3">
      {label && (
        <p role="status" className="sr-only">
          {label}
        </p>
      )}
      <div aria-hidden="true">
        <div className="flex min-h-11 items-center">
          <Skeleton className="h-6 w-28" />
        </div>
        <ul className="divide-hub-canvas divide-y sm:divide-y-0">
          {rows.map((row) => (
            <li key={row} className="flex items-center gap-3 py-3.5 sm:py-4">
              <div className="grid flex-1 gap-2">
                <Skeleton className={row % 2 ? 'h-5 w-3/5' : 'h-5 w-4/5'} />
                <Skeleton className="bg-hub-soft h-4 w-1/2 max-w-64" />
              </div>
              <Skeleton className="bg-hub-soft h-8 w-12 rounded-lg" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  ));
}
