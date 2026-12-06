import type { ReactNode } from 'react';

import Button from '@/shared/ui/Button';

type Props = {
  title: string;
  metadata: string;
  backLink: ReactNode;
  saveControl?: ReactNode;
  status: ReactNode;
  period?: string;
  officialUrl?: string | null;
  pdfUrl?: string | null;
  children?: ReactNode;
};

export default function HousingNoticeHeader({
  title,
  metadata,
  backLink,
  saveControl,
  status,
  period,
  officialUrl,
  pdfUrl,
  children,
}: Props) {
  return (
    <header className="mb-8 sm:mb-10">
      <div className="mb-5 sm:mb-7">{backLink}</div>
      <p className="text-hub-muted mb-2 text-sm font-medium">{metadata}</p>
      <h1 className="hub-page-heading">{title}</h1>
      <p className="text-hub-muted mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm tabular-nums">
        <span>공고 전체</span>
        <strong className="text-hub-ink font-semibold">{status}</strong>
        {period && <span>{period}</span>}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
        {officialUrl && (
          <Button
            asChild
            variant="primary"
            className="inline-flex min-h-11 items-center rounded-md px-4 font-semibold"
          >
            <a href={officialUrl}>공식 공고 보기</a>
          </Button>
        )}
        {pdfUrl && (
          <a href={pdfUrl} className="hub-source-link inline-flex min-h-11 items-center">
            모집공고 PDF
          </a>
        )}
        {saveControl}
      </div>
      {children}
    </header>
  );
}
