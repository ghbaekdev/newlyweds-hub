import type { ReactNode } from 'react';

import { formatHousingLocations } from '@/entities/housing-notices/lib/formatHousingLocations';
import { myhomePdfLabels, MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import HousingNoticeHeader from './HousingNoticeHeader';

type Props = {
  backLink: ReactNode;
  notice: MyhomeCatalogItem;
  saveControl?: ReactNode;
  benefitControl?: ReactNode;
  matchControl?: ReactNode;
  publicationControl?: ReactNode;
  applicationStatus: ReactNode;
};

export default function HousingNoticeCatalogView({
  notice,
  backLink,
  saveControl,
  benefitControl,
  matchControl,
  publicationControl,
  applicationStatus,
}: Props) {
  const { summary, locations } = formatHousingLocations(notice.regions);
  const official = notice.resolvedOfficialUrl ?? notice.officialUrl;
  const documentAvailable =
    notice.pdfStatus === MyhomePdfStatus.PARSED || notice.pdfStatus === MyhomePdfStatus.NO_TEXT;
  const pdf = documentAvailable ? notice.pdfUrl : null;
  const scheduleAvailable =
    notice.pdfStatus !== MyhomePdfStatus.CANCELLED &&
    notice.pdfStatus !== MyhomePdfStatus.CORRECTION_PENDING &&
    (!notice.documentRevision || documentAvailable);
  const sources = new Map(
    (notice.aliases ?? []).flatMap(({ slug, officialUrl }) =>
      officialUrl && officialUrl !== official ? [[officialUrl, slug] as const] : [],
    ),
  );

  return (
    <main className="hub-page">
      <div className="hub-reading hub-page-content">
        <article>
          <HousingNoticeHeader
            backLink={backLink}
            saveControl={saveControl}
            title={notice.title}
            metadata={[
              notice.kind === MyhomeKind.RENT ? '공공임대' : '공공분양',
              notice.supplier,
              notice.supplyType,
              summary,
            ]
              .filter(Boolean)
              .join(' · ')}
            status={scheduleAvailable ? applicationStatus : myhomePdfLabels[notice.pdfStatus]}
            period={
              scheduleAvailable && (notice.startsOn || notice.endsOn)
                ? `${notice.startsOn ?? '시작일 미정'} ~ ${notice.endsOn ?? '마감일 미정'}`
                : undefined
            }
            officialUrl={official}
            pdfUrl={pdf}
          >
            {locations.length > 1 && (
              <details className="mt-2 text-sm">
                <summary className="text-hub-muted w-fit cursor-pointer py-2">
                  전체 공급 지역 보기
                </summary>
                <p className="text-hub-muted mt-1 leading-relaxed">{locations.join(', ')}</p>
              </details>
            )}
            {sources.size > 0 && (
              <ul aria-label="연결된 공고" className="mt-2 flex flex-wrap gap-x-4 text-sm">
                {[...sources].map(([url, slug]) => (
                  <li key={url}>
                    <a href={url} className="hub-source-link inline-flex min-h-11 items-center">
                      {slug.startsWith('rent-') || slug.startsWith('sale-')
                        ? '마이홈 공고'
                        : '연결된 기관 공고'}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </HousingNoticeHeader>
          <div className="min-w-0 space-y-8">
            {matchControl}
            {scheduleAvailable && (notice.announceDate || notice.noticeStatus) && (
              <section className="border-hub-line border-t pt-6" aria-labelledby="catalog-schedule">
                <h2 id="catalog-schedule" className="text-xl font-bold tracking-tight">
                  공고 일정
                </h2>
                <dl className="mt-3 grid grid-cols-[5.5rem_1fr] gap-x-4 gap-y-2 text-sm">
                  {notice.announceDate && (
                    <>
                      <dt className="font-semibold">공고일</dt>
                      <dd>{notice.announceDate}</dd>
                    </>
                  )}
                  {notice.noticeStatus && (
                    <>
                      <dt className="font-semibold">공고 구분</dt>
                      <dd>{notice.noticeStatus}</dd>
                    </>
                  )}
                </dl>
              </section>
            )}
            {publicationControl}
            {benefitControl}
            {!pdf && scheduleAvailable && (
              <p className="text-hub-muted text-sm">
                공고문 상태 · {myhomePdfLabels[notice.pdfStatus]}
              </p>
            )}
          </div>
        </article>
      </div>
    </main>
  );
}
