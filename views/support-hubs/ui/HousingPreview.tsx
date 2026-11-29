import { CalendarDays, MapPin } from 'lucide-react';
import Link from 'next/link';

import type { MyhomeNoticeSummary } from '@/entities/housing-notices/model/myhomeNoticeDetails';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

type Props = { notices: MyhomeNoticeSummary[] | null };

export default function HousingPreview({ notices }: Props) {
  return notices?.length ? (
    <ul className="mt-2 grid sm:grid-cols-2 sm:gap-x-7">
      {notices.map((notice) => {
        const [location, ...otherLocations] = notice.location.split(', ');
        const end =
          notice.catalogPeriod?.endsOn ??
          notice.applicationPeriods
            ?.map(({ closesOn }) => closesOn)
            .sort()
            .at(-1);
        const kind = notice.kind === MyhomeKind.RENT ? '공공임대' : '공공분양';

        return (
          <li key={notice.slug} className="border-hub-line border-b">
            <Link
              href={`/housing/${notice.slug}`}
              prefetch={false}
              className="group grid h-full content-start justify-items-start gap-2 py-4 sm:py-5"
            >
              <span className="bg-hub-soft text-hub-accent rounded-md px-2 py-1 text-xs font-semibold">
                {notice.supplier || kind}
              </span>
              <h3 className="text-lg leading-snug font-bold group-hover:underline">
                {notice.title}
              </h3>
              <p className="text-hub-muted flex items-start gap-1.5 text-sm">
                <MapPin size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>
                  {location}
                  {otherLocations.length > 0 && ` 외 ${otherLocations.length}곳`}
                  {notice.supplier && ` · ${kind}`}
                </span>
              </p>
              <p className="text-hub-muted flex items-center gap-1.5 text-sm">
                <CalendarDays size={16} aria-hidden="true" className="shrink-0" />
                {notice.cancelled ? (
                  '취소된 공고'
                ) : end ? (
                  <>
                    <time dateTime={end}>{end.replaceAll('-', '. ')}</time> 마감
                  </>
                ) : (
                  '마감일 확인 필요'
                )}
              </p>
            </Link>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="text-hub-muted py-4 text-sm">
      {notices ? '표시할 주택 공고가 없습니다.' : '주택 공고를 불러오지 못했습니다.'}
    </p>
  );
}
