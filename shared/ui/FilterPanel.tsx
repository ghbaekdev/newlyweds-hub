import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';
import Collapsible, { CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/Collapsible';

type Props = {
  children: ReactNode;
  primaryFilters: ReactNode;
  hasConditions?: boolean;
  activeCount?: number;
  reset?: ReactNode;
};

export default function FilterPanel({
  children,
  primaryFilters,
  hasConditions,
  activeCount,
  reset,
}: Props) {
  const compact = activeCount !== undefined;

  return (
    <Collapsible className="min-w-0">
      <div
        className={cn(
          'flex flex-wrap',
          compact
            ? 'items-center gap-2 lg:*:data-[slot=select-trigger]:w-full'
            : 'items-end gap-x-4 gap-y-2',
        )}
      >
        {primaryFilters}
        <CollapsibleTrigger
          className={cn(
            'group focus-visible:outline-ring inline-flex min-h-11 cursor-pointer items-center rounded-[0.625rem] text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2',
            compact
              ? 'text-hub-muted hover:bg-hub-filter-surface data-[state=open]:bg-hub-filter-surface gap-1 px-2.5 sm:gap-1.5 sm:px-3'
              : 'border-hub-control hover:bg-hub-row-hover gap-2 border px-3',
          )}
        >
          상세 필터
          {compact && activeCount > 0 && (
            <span className="text-hub-filter-blue">
              <span aria-hidden="true">{activeCount}</span>
              <span className="sr-only">{activeCount}개 적용</span>
            </span>
          )}
          {!compact && hasConditions && <span className="text-hub-accent text-xs">적용 중</span>}
          <ChevronDown
            size={compact ? 12 : 16}
            aria-hidden="true"
            className="text-hub-muted group-data-[state=open]:rotate-180"
          />
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent
        forceMount
        className={cn(
          'border-hub-line data-[state=closed]:hidden',
          compact ? 'border-hub-canvas mt-4 border-t pt-4' : 'mt-4 border-y py-4',
        )}
      >
        {children}
        {reset && <div className={compact ? 'mt-1' : 'mt-3'}>{reset}</div>}
      </CollapsibleContent>
    </Collapsible>
  );
}
