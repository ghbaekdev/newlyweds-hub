import { cn } from '@/shared/lib/cn';

type Props = {
  label?: string;
  variant?: 'rows' | 'catalog' | 'page' | 'stats' | 'preview';
  className?: string;
};

export default function LoadingSkeleton({ label, variant = 'rows', className }: Props) {
  return (
    <div className={className}>
      {label && (
        <p role="status" className="sr-only">
          {label}
        </p>
      )}
      <div
        aria-hidden="true"
        className={cn(
          'motion-safe:animate-[pulse_1.6s_ease-in-out_3]',
          variant === 'catalog' && 'hub-catalog',
          variant === 'stats' && 'grid grid-cols-2 gap-3 sm:grid-cols-4',
        )}
      >
        {variant === 'catalog' && (
          <div className="border-hub-line flex gap-3 rounded-xl border bg-white p-4 md:grid">
            <div className="bg-hub-line h-4 w-16 self-center rounded" />
            <div className="bg-hub-bg h-10 flex-1 rounded-md" />
            <div className="bg-hub-bg h-10 flex-1 rounded-md" />
            <div className="bg-hub-bg hidden h-10 rounded-md md:block" />
          </div>
        )}
        {variant === 'stats' ? (
          Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="border-hub-line grid gap-2 rounded-xl border bg-white p-3">
              <div className="bg-hub-line h-3 w-20 rounded" />
              <div className="bg-hub-soft h-6 w-12 rounded" />
            </div>
          ))
        ) : (
          <div className="min-w-0">
            {variant === 'catalog' && <div className="bg-hub-line mb-3 h-5 w-28 rounded" />}
            <div
              className={cn(
                'divide-hub-line divide-y',
                variant !== 'preview' &&
                  'border-hub-line overflow-hidden rounded-xl border bg-white',
              )}
            >
              {Array.from(
                { length: variant === 'rows' || variant === 'preview' ? 2 : 4 },
                (_, index) => (
                  <div
                    key={index}
                    className={cn(
                      'grid min-h-16 content-center gap-2 py-3',
                      variant !== 'preview' && 'px-4',
                      variant === 'preview' && index > 0 && 'max-sm:hidden',
                    )}
                  >
                    <div className="bg-hub-line h-4 w-2/3 max-w-sm rounded" />
                    <div className="bg-hub-soft h-3 w-1/3 max-w-40 rounded" />
                  </div>
                ),
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
