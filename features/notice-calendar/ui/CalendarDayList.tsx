import { MapPin } from 'lucide-react';
import Link from 'next/link';

import Button from '@/shared/ui/Button';

import type { CalendarDay } from '../lib/calendarDays';
import { daySections } from '../lib/calendarDaySections';
import { noticeMeta } from '../lib/calendarDayText';
import type { CalendarNotice } from '../model/types';

type Props = {
  day: CalendarDay | undefined;
  /** 필터 때문에 이 달에 남은 공고가 없는지 */
  monthFilteredOut: boolean;
  onReset: () => void;
};

/** 선택한 날의 공고를 접수 마감·시작 등으로 묶은 목록. 없으면 빈 안내. */
export default function CalendarDayList({ day, monthFilteredOut, onReset }: Props) {
  const sections = daySections(day);

  return (
    <>
      {sections.map(({ title, rows }) => (
        <section key={title} className="mt-5 first-of-type:mt-0">
          <h3 className="border-hub-line flex items-baseline gap-1.5 border-b pb-2 text-[0.9375rem] font-bold">
            {title}
            <span className="text-hub-muted text-[0.8125rem] font-medium tabular-nums">
              {rows.length}건
            </span>
          </h3>
          <ul className="divide-hub-line -mx-2.5 divide-y">
            {rows.map(({ notice, stage }) => (
              <NoticeRow key={`${notice.key}-${stage}`} notice={notice} stage={stage} />
            ))}
          </ul>
        </section>
      ))}
      {sections.length === 0 && (
        <div
          role="status"
          className="border-hub-line grid justify-items-center gap-3 border-t px-4 py-10 text-center text-sm first:border-t-0"
        >
          {monthFilteredOut ? (
            <>
              <p className="font-semibold">조건에 맞는 공고가 없어요.</p>
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 cursor-pointer rounded-md px-4 font-semibold"
                onClick={onReset}
              >
                필터 초기화
              </Button>
            </>
          ) : (
            <p className="text-hub-muted">이 날은 접수를 시작하거나 마감하는 공고가 없어요.</p>
          )}
        </div>
      )}
    </>
  );
}

type NoticeRowProps = { notice: CalendarNotice; stage: string | null };

function NoticeRow({ notice, stage }: NoticeRowProps) {
  return (
    <li className="hover:bg-hub-row-hover relative flex items-center gap-1 px-2.5 py-2.5">
      <div className="min-w-0 flex-1">
        {stage && <p className="text-hub-accent text-[0.8125rem] font-bold">{stage}</p>}
        <p className="text-[0.9375rem] leading-snug font-semibold">
          {/* 줄 전체가 상세로 가는 링크다. 지도 링크만 그 위에 올린다. */}
          <Link href={notice.href} prefetch={false} className="after:absolute after:inset-0">
            <span className="line-clamp-2">{notice.title}</span>
          </Link>
        </p>
        <p className="text-hub-muted mt-0.5 text-[0.8125rem] tabular-nums">{noticeMeta(notice)}</p>
      </div>
      {notice.mapHref && (
        <Link
          href={notice.mapHref}
          prefetch={false}
          aria-label={`${notice.title} 지도에서 보기`}
          title="지도에서 보기"
          className="text-hub-muted hover:bg-hub-filter-hover relative -mr-2 grid size-11 shrink-0 place-items-center rounded-md"
        >
          <MapPin aria-hidden="true" className="size-4.5" />
        </Link>
      )}
    </li>
  );
}
