import { ArrowUpRight, FileText } from 'lucide-react';
import type { ReactNode } from 'react';

import { myhomePdfLabels, MyhomePdfStatus } from '@/entities/housing-notices/model/myhomeCatalog';
import type { MyhomeCatalogItem } from '@/entities/housing-notices/model/myhomeCatalog';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import Button from '@/shared/ui/Button';

type Props = {
  backLink: ReactNode;
  notice: MyhomeCatalogItem;
  saveControl?: ReactNode;
  benefitControl?: ReactNode;
  matchControl?: ReactNode;
};

export default function HousingNoticeCatalogView({
  notice,
  backLink,
  saveControl,
  benefitControl,
  matchControl,
}: Props) {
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
      <div className="hub-container hub-page-content">
        <article className="hub-panel p-4 sm:p-7 lg:p-8">
          <header className="border-hub-line flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            {backLink}
            {saveControl}
          </header>
          <div className="pt-7 pb-8 sm:pt-10">
            <p className="text-hub-accent text-sm font-semibold">
              {notice.kind === MyhomeKind.RENT ? '공공임대' : '공공분양'}
              {notice.supplier && ` · ${notice.supplier}`}
              {notice.supplyType && ` · ${notice.supplyType}`}
            </p>
            <h1 className="hub-page-heading mt-3 max-w-4xl">{notice.title}</h1>
            <p className="text-hub-muted mt-3 text-sm">{notice.regions.join(', ')}</p>
          </div>
          <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <aside
              aria-label="공고 주요 정보"
              className="hub-panel bg-hub-row-hover min-w-0 p-4 lg:col-start-2 lg:row-start-1"
            >
              <h2 className="text-xl font-bold">공고 주요 정보</h2>
              <dl className="border-hub-line mt-3 grid grid-cols-[5rem_minmax(0,1fr)] gap-y-2 border-t pt-3 text-sm">
                <dt className="font-semibold">공급 지역</dt>
                <dd>{notice.regions.join(', ') || '미제공'}</dd>
                <dt className="font-semibold">접수 기간</dt>
                <dd>
                  {scheduleAvailable
                    ? [notice.startsOn, notice.endsOn].filter(Boolean).join(' ~ ') || '미제공'
                    : myhomePdfLabels[notice.pdfStatus]}
                </dd>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
                {official && (
                  <Button asChild>
                    <a
                      href={official}
                      className="hover:bg-primary-hover bg-hub-accent inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-white"
                    >
                      공식 공고 보기 <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  </Button>
                )}
                {pdf && (
                  <Button asChild>
                    <a
                      href={pdf}
                      className="border-hub-control text-hub-accent hover:bg-hub-row-hover inline-flex min-h-11 items-center gap-2 rounded-lg border px-4"
                    >
                      <FileText size={16} aria-hidden="true" /> 모집공고 PDF
                    </a>
                  </Button>
                )}
              </div>
              {sources.size > 0 && (
                <ul aria-label="연결된 공고" className="mt-3 space-y-1 text-sm">
                  {[...sources].map(([url, slug]) => (
                    <li key={url}>
                      <a href={url} className="text-hub-accent underline">
                        {slug.startsWith('rent-') || slug.startsWith('sale-')
                          ? '마이홈 공고'
                          : '연결된 기관 공고'}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </aside>
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
              {scheduleAvailable && (
                <section
                  className="border-hub-line border-t py-6"
                  aria-labelledby="catalog-schedule"
                >
                  <h2 id="catalog-schedule" className="text-2xl font-bold tracking-tight">
                    공고 일정
                  </h2>
                  <dl className="mt-3 grid grid-cols-[5.5rem_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt className="font-semibold">공고일</dt>
                    <dd>{notice.announceDate ?? '미제공'}</dd>
                    <dt className="font-semibold">접수 기간</dt>
                    <dd>
                      {notice.startsOn || notice.endsOn
                        ? `${notice.startsOn ?? '미정'} ~ ${notice.endsOn ?? '미정'}`
                        : '미제공'}
                    </dd>
                    <dt className="font-semibold">공고 구분</dt>
                    <dd>{notice.noticeStatus || '미제공'}</dd>
                  </dl>
                  <p className="text-hub-muted mt-3 text-sm">
                    신청 대상별 일정은 공식 공고에서 확인하세요.
                  </p>
                </section>
              )}
              <div className="space-y-6 pb-6">
                {matchControl}
                {benefitControl}
              </div>
              <section className="border-hub-line border-t pt-6" aria-labelledby="catalog-document">
                <h2 id="catalog-document" className="text-2xl font-bold tracking-tight">
                  공고문 확인
                </h2>
                <p className="text-hub-muted mt-2 text-sm font-semibold">
                  {myhomePdfLabels[notice.pdfStatus]}
                </p>
              </section>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
