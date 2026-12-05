import type { ReactNode } from 'react';

type Props = {
  title: string;
  description?: string;
  children?: ReactNode;
};

export default function PageHeading({ title, description, children }: Props) {
  return (
    <header className="hub-blue-banner mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 rounded-xl px-5 py-5 text-white sm:mb-7 sm:px-7">
      <div className="min-w-0">
        <h1 className="hub-page-heading text-white!">{title}</h1>
        {description && <p className="mt-2 leading-relaxed text-blue-100">{description}</p>}
      </div>
      {children && <div className="text-hub-ink rounded-lg bg-white px-3 py-1">{children}</div>}
    </header>
  );
}
