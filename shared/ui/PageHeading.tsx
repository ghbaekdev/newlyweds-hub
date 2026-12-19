import type { ReactNode } from 'react';

type Props = {
  title: string;
  description?: string;
  children?: ReactNode;
};

export default function PageHeading({ title, description, children }: Props) {
  return (
    <header className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 px-1 sm:mb-6">
      <div className="min-w-0">
        <h1 className="hub-page-heading">{title}</h1>
        {description && <p className="text-hub-muted mt-2 leading-relaxed">{description}</p>}
      </div>
      {children}
    </header>
  );
}
