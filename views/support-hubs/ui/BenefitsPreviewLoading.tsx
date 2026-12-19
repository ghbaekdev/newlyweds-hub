import Skeleton from '@/shared/ui/Skeleton';

const rows = [0, 1, 2, 3];

/** BenefitsPreview 자리 */
export default function BenefitsPreviewLoading() {
  return (
    <>
      <p role="status" className="sr-only">
        지원 혜택을 불러오는 중이에요.
      </p>
      <ul aria-hidden="true" className="grid grid-cols-2 gap-3 sm:block">
        {rows.map((row) => (
          <li
            key={row}
            className="grid min-h-27 content-start gap-2 rounded-[1.25rem] bg-white px-4 py-4.5 sm:min-h-0 sm:bg-transparent sm:px-5 sm:py-3.5"
          >
            <Skeleton className="h-4 w-14" />
            <Skeleton className={row % 2 ? 'h-5 w-3/5' : 'h-5 w-4/5'} />
          </li>
        ))}
      </ul>
    </>
  );
}
