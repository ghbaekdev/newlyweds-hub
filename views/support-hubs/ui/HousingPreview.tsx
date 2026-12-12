import Link from 'next/link';

import { formatHousingLocations } from '@/entities/housing-notices/lib/formatHousingLocations';
import type { HousingNoticeSummary } from '@/entities/housing-notices/model/housingNotice';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

type Props = { notices: HousingNoticeSummary[] | null };

const koreanDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' });

export default function HousingPreview({ notices }: Props) {
  return notices?.length ? (
    <ul className="divide-hub-line divide-y">
      {notices.map((notice) => {
        const { summary: location } = formatHousingLocations(notice.regions);
        const end = notice.closesAt === null ? null : koreanDate.format(notice.closesAt);
        const kind = notice.kind === MyhomeKind.RENT ? '공공임대' : '공공분양';

        return (
          <li key={notice.slug}>
            <Link
              href={`/housing/${notice.slug}`}
              prefetch={false}
              className="hover:bg-hub-row-hover block py-4 focus-visible:-outline-offset-2"
            >
              <h3 className="hub-result-title">{notice.title}</h3>
              <p className="text-hub-muted mt-1 text-sm">
                {[notice.supplier, location, kind].filter(Boolean).join(' · ')}
              </p>
              <p className="text-hub-muted mt-0.5 text-sm tabular-nums">
                {end ? (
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
