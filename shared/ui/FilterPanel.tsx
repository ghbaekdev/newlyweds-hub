import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import type { ReactNode } from 'react';

import Card from '@/shared/ui/Card';
import Collapsible, { CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/Collapsible';

type Props = { children: ReactNode; hasConditions: boolean };

export default function FilterPanel({ children, hasConditions }: Props) {
  return (
    <Collapsible asChild>
      <Card className="hub-panel hub-catalog-filters min-w-0 self-start">
        <h2 className="border-hub-line hidden items-center gap-2 border-b px-4 py-3.5 font-bold md:flex">
          <SlidersHorizontal size={17} aria-hidden="true" className="text-hub-accent" /> 검색 조건
        </h2>
        <CollapsibleTrigger className="group flex min-h-12 w-full cursor-pointer items-center justify-between px-4 font-bold md:hidden">
          <span className="flex items-center gap-2">
            <SlidersHorizontal size={17} aria-hidden="true" className="text-hub-accent" />
            검색 조건
            {hasConditions && <span className="text-hub-accent text-xs">적용 중</span>}
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="text-hub-accent group-data-[state=open]:rotate-180 motion-safe:transition-transform"
          />
        </CollapsibleTrigger>
        <CollapsibleContent
          forceMount
          className="px-4 pb-4 data-[state=closed]:hidden md:pt-3 md:data-[state=closed]:block"
        >
          {children}
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
