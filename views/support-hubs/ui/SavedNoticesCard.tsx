import Link from 'next/link';

import { ApplicationStatus } from '@/entities/housing-notices/model/applicationStatus';
import type { SavedNoticeRow } from '@/entities/saved-housing-notices/model/savedNoticeRow';

import { accountPath } from '@/shared/lib/auth/returnPath';
import { cn } from '@/shared/lib/cn';
import SectionCard from '@/shared/ui/SectionCard';

type Props = {
  /** 홈에 보여줄 줄 */
  notices: SavedNoticeRow[];
  /** 저장한 공고 전체 건수 */
  total: number;
};

/** 로그인한 사람이 저장해 둔 공고 묶음. 마감 임박보다 먼저 놓인다. */
export default function SavedNoticesCard({ notices, total }: Props) {
  return (
    <SectionCard
      id="hub-saved"
      title="저장한 공고"
      count={total}
      action={
        <Link
          href={accountPath}
          prefetch={false}
          aria-label="저장한 공고 전체 보기"
          className="text-hub-subtle hover:text-hub-ink inline-flex min-h-11 shrink-0 items-center text-sm sm:text-[0.9375rem]"
        >
          전체 보기
        </Link>
      }
    >
      <ul className="max-sm:divide-hub-canvas max-sm:divide-y">
        {notices.map((notice) => {
          const row = (
            <>
              <span className="grid min-w-0 flex-1 gap-1">
                <span className="leading-snug font-semibold sm:text-[1.0625rem]">
                  {notice.title}
                </span>
                <span className="text-hub-subtle text-[0.8125rem] sm:text-sm">
                  {[notice.kindLabel, notice.location].filter(Boolean).join(' · ')}
                </span>
                {notice.changed && (
                  <span className="text-hub-urgent-ink text-[0.8125rem] font-medium">
                    저장한 뒤 공고문이 바뀌었어요
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'shrink-0 rounded-lg px-2.5 py-1.5 text-sm font-bold',
                  notice.status === ApplicationStatus.OPEN
                    ? 'bg-hub-filter-blue-surface text-hub-blue-ink'
                    : 'bg-hub-canvas text-hub-muted',
                )}
              >
                {notice.status}
              </span>
            </>
          );
          return (
            <li key={notice.notice_slug}>
              {notice.detailHref ? (
                <Link
                  href={notice.detailHref}
                  prefetch={false}
                  className="hub-card-row flex items-center gap-3"
                >
                  {row}
                </Link>
              ) : (
                <div className="flex items-center gap-3 py-3.5 sm:px-5 sm:py-4">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
