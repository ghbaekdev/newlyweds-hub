import type { ReactNode } from 'react';

import Button from '@/shared/ui/Button';

type Props = {
  title: string;
  status: string;
  metadata: string;
  announceDate?: string | null;
  period?: string;
  facts?: string[];
  backLink: ReactNode;
  saveControl?: ReactNode;
  shareControl?: ReactNode;
  /** 지도 화면이 이 공고를 보여줄 때 "지도에서 보기" */
  mapLink?: ReactNode;
  /** 캘린더에 이 공고가 있을 때 "캘린더에서 보기" */
  calendarLink?: ReactNode;
  official?: { url: string; label: string };
  pdfUrl?: string | null;
  /** 기관이 HWP로만 올려 우리가 PDF로 바꾼 사본이면 true */
  pdfConverted?: boolean;
  children?: ReactNode;
};

export default function HousingNoticeHeader({
  title,
  status,
  metadata,
  announceDate,
  period,
  facts,
  backLink,
  saveControl,
  shareControl,
  mapLink,
  calendarLink,
  official,
  pdfUrl,
  pdfConverted,
  children,
}: Props) {
  return (
    <header id="notice-overview" className="mb-8 scroll-mt-4 sm:mb-10">
      <div className="mb-5 sm:mb-7">{backLink}</div>
      <p className="text-hub-muted mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm font-medium">
        <strong className="text-hub-accent font-semibold">{status}</strong>
        <span>{metadata}</span>
        {announceDate && (
          <span className="tabular-nums">공고일 {announceDate.replaceAll('-', '.')}</span>
        )}
      </p>
      <h1 className="hub-page-heading">{title}</h1>
      <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
        {official && (
          <Button
            asChild
            variant="primary"
            className="inline-flex min-h-11 items-center rounded-md px-4"
          >
            <a href={official.url} target="_blank" rel="noreferrer">
              {official.label}
            </a>
          </Button>
        )}
        {mapLink}
        {calendarLink}
        {pdfUrl && (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noreferrer"
            className="hub-source-link inline-flex min-h-11 items-center px-1"
          >
            {pdfConverted ? 'PDF 변환본 보기' : '원문 보기'}
          </a>
        )}
        {/* 줄이 바뀌어도 저장과 공유는 붙어 다닌다. */}
        <div className="flex items-center gap-2">
          {saveControl}
          {shareControl}
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 tabular-nums">
        <dt className="text-hub-muted">신청 기간</dt>
        <dd className="font-semibold">{period ?? '확인 필요'}</dd>
        {facts && (
          <>
            <dt className="text-hub-muted">공급 조건</dt>
            <dd>{facts.join(' · ')}</dd>
          </>
        )}
      </dl>
      {children}
    </header>
  );
}
