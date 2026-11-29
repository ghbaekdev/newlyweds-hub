import Link from 'next/link';

import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

type Props = { notices: MyhomeNoticeSummary[] | null };

export default function HousingPreview({ notices }: Props) {
  return notices?.length ? (
    <ul className="divide-hub-line divide-y">
      {notices.map((notice) => {
        const [location, ...otherLocations] = notice.location.split(', ');
        const start = notice.applicationPeriods?.[0]?.opensOn ?? notice.catalogPeriod?.startsOn;
        return (
          <li key={notice.slug} className="max-sm:nth-[n+2]:hidden">
            <Link
              href={`/housing/${notice.slug}`}
              prefetch={false}
              className="group flex min-h-16 items-center justify-between gap-3 py-2"
            >
              <span className="grid gap-0.5">
                <span className="text-hub-muted text-sm">
                  {notice.kind === MyhomeKind.RENT ? '공공임대' : '공공분양'}
                  {location && ` · ${location}`}
                  {otherLocations.length > 0 && ` 외 ${otherLocations.length}곳`}
                </span>
                <strong className="leading-snug group-hover:underline">{notice.title}</strong>
              </span>
              {start && (
                <time dateTime={start} className="text-hub-accent shrink-0 text-sm font-semibold">
                  {start.slice(5).replace('-', '.')}
                </time>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="text-hub-muted py-2 text-sm">
      {notices ? '표시할 주택 공고가 없습니다.' : '주택 공고 요약을 불러오지 못했습니다.'}
    </p>
  );
}
