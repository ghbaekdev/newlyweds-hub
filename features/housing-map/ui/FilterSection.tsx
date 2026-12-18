import type { ReactNode } from 'react';

import { filterSectionId, type MapFilterSection } from '../lib/mapFilterOptions';

type Props = { id: MapFilterSection; title: string; hint?: string; children: ReactNode };

export default function FilterSection({ id, title, hint, children }: Props) {
  return (
    <section
      id={filterSectionId(id)}
      aria-labelledby={`${filterSectionId(id)}-title`}
      className="border-hub-soft px-5 pt-6 pb-2 not-first:border-t-8 md:px-6"
    >
      <h3
        id={`${filterSectionId(id)}-title`}
        className="mb-3 flex flex-wrap items-baseline gap-x-2 text-base font-bold"
      >
        {title}
        {hint && <span className="text-hub-muted text-xs font-medium">{hint}</span>}
      </h3>
      {children}
    </section>
  );
}
