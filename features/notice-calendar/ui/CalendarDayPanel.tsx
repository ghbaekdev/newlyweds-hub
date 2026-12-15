import { MapPin } from 'lucide-react';
import Link from 'next/link';

import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';

import type { CalendarDay } from '../lib/calendarDays';
import { daySections } from '../lib/calendarDaySections';
import { dayLabel, noticeMeta } from '../lib/calendarDayText';
import type { CalendarNotice } from '../model/types';

type Props = {
  day: CalendarDay | undefined;
  /** YYYY-MM-DD */
  date: string;
  today: string;
  /** 로그인했으면 null */
  loginHref: string | null;
  savedFailed: boolean;
  /** 필터 때문에 이 달에 남은 공고가 없는지 */
  monthFilteredOut: boolean;
  onReset: () => void;
};

/** 선택한 날의 공고 목록. */
export default function CalendarDayPanel({
  day,
  date,
  today,
  loginHref,
  savedFailed,
  monthFilteredOut,
  onReset,
}: Props) {
  const sections = daySections(day);

  return (
    <section
      aria-labelledby="calendar-day-heading"
      className="min-w-0 lg:sticky lg:top-0 lg:-mx-3 lg:max-h-dvh lg:self-start lg:overflow-y-auto lg:px-3 lg:pb-6"
    >
      <div aria-live="polite" className="mb-4 lg:mt-2">
        <h2
          id="calendar-day-heading"
          className="flex items-center gap-2 text-xl font-bold tracking-[-0.02em]"
        >
          {dayLabel(date)}
          {date === today && (
            <Badge className="bg-hub-accent px-1.5 py-0.5 tracking-normal text-white">오늘</Badge>
          )}
        </h2>
        <p className="text-hub-muted mt-0.5 text-sm tabular-nums">
          접수 마감 {day?.closes.length ?? 0}건 · 접수 시작 {day?.opens.length ?? 0}건
        </p>
      </div>
      {loginHref && (
        <p className="bg-hub-filter-surface text-hub-muted mb-5 rounded-lg px-3.5 py-3 text-sm leading-relaxed">
          로그인하면 관심 공고의 특별공급·순위별 접수·발표·계약 일정이 달력에 따로 보여요.{' '}
          <Link
            href={loginHref}
            prefetch={false}
            className="text-hub-accent font-semibold underline underline-offset-3"
          >
            로그인
          </Link>
        </p>
      )}
      {savedFailed && (
        <p
          role="status"
          className="bg-hub-filter-surface text-hub-muted mb-5 rounded-lg px-3.5 py-3 text-sm"
        >
          관심 공고를 불러오지 못했어요.
        </p>
      )}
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
          className="border-hub-line grid justify-items-center gap-3 border-t px-4 py-10 text-center text-sm"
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
    </section>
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
