import { ArrowUpRight, FileText } from 'lucide-react';
import type { ReactNode } from 'react';

import HousingNoticeSelection from '@/widgets/housing-notice-details/ui/HousingNoticeSelection';

import type { MyhomeNoticeDetail } from '@/entities/housing-notices/model/myhomeNoticeDetails';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import Button from '@/shared/ui/Button';

type Props = {
  backLink: ReactNode;
  notice: MyhomeNoticeDetail;
  saveControl?: ReactNode;
  benefitControl?: ReactNode;
  matchControl?: ReactNode;
};

export default function HousingNoticeDetailView({
  notice,
  backLink,
  saveControl,
  benefitControl,
  matchControl,
}: Props) {
  const {
    applicationPeriods,
    eligibility,
    eligibilityAsOf,
    location,
    kind,
    title,
    reviewNote,
    source,
    supply,
  } = notice;

  return (
    <main className="hub-page">
      <div className="hub-container hub-page-content">
        <article className="hub-panel p-4 sm:p-7 lg:p-8">
          <header className="border-hub-line flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            {backLink}
            {saveControl}
          </header>
          <div className="pt-7 pb-8 sm:pt-10 sm:pb-10">
            <p className="text-hub-accent text-sm font-semibold">
              {kind === MyhomeKind.RENT ? '공공임대' : '공공분양'} · {location}
            </p>
            <h1 className="hub-page-heading mt-3 max-w-4xl">{title}</h1>
          </div>
          <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <aside
              aria-label="공고 주요 정보"
              className="hub-panel bg-hub-row-hover min-w-0 p-4 lg:col-start-2 lg:row-start-1"
            >
              <h2 className="text-xl font-bold">공고 주요 정보</h2>
              <dl className="border-hub-line mt-3 grid grid-cols-[5rem_minmax(0,1fr)] gap-y-2 border-t pt-3 text-sm">
                <dt className="font-semibold">공급 지역</dt>
                <dd>{location}</dd>
                <dt className="font-semibold">접수 기간</dt>
                <dd>
                  {applicationPeriods[0]
                    ? `${applicationPeriods[0].opensOn} ~ ${applicationPeriods[0].closesOn}`
                    : '미제공'}
                </dd>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
                <Button asChild>
                  <a
                    href={source.supplierNoticeUrl}
                    className="hover:bg-primary-hover bg-hub-accent inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-white"
                  >
                    LH 공식 공고 보기 <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                </Button>
                <Button asChild>
                  <a
                    href={source.pdfUrl}
                    className="border-hub-control text-hub-accent hover:bg-hub-row-hover inline-flex min-h-11 items-center gap-2 rounded-lg border px-4"
                  >
                    <FileText size={16} aria-hidden="true" /> 모집공고 PDF
                  </a>
                </Button>
              </div>
            </aside>
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">
              {reviewNote && (
                <p className="mb-6 border-l-4 border-[#b4772a] bg-[#fff3df] px-4 py-3 text-sm leading-6 text-[#623b10]">
                  {reviewNote}
                </p>
              )}
              <div className="space-y-8">
                <section className="border-hub-line border-t pt-6" aria-labelledby="schedule">
                  <h2 id="schedule" className="text-2xl font-bold tracking-tight">
                    접수 일정
                  </h2>
                  <dl className="divide-hub-line mt-3 divide-y">
                    {applicationPeriods.map((period) => (
                      <div
                        key={period.group}
                        className="grid gap-1 py-3 text-sm sm:grid-cols-[14rem_minmax(0,1fr)]"
                      >
                        <dt className="font-semibold">{period.group}</dt>
                        <dd className="text-hub-muted">
                          {period.opensOn} {period.opensAt} ~ {period.closesOn} {period.closesAt}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <a
                    href={`${source.pdfUrl}#page=${applicationPeriods[0].sourcePage}`}
                    className="text-hub-accent text-sm underline underline-offset-4"
                  >
                    일정 근거 · 원문 {applicationPeriods[0].sourcePage}쪽
                  </a>
                </section>
                {supply && (
                  <section className="border-hub-line border-t pt-6" aria-labelledby="supply">
                    <h2 id="supply" className="text-2xl font-bold tracking-tight">
                      공급 규모
                    </h2>
                    <p className="text-hub-muted mt-3 text-sm leading-6">
                      전용면적 {supply.exclusiveAreaSquareMeters}㎡ · 공공분양{' '}
                      {supply.publicSaleUnitsIncludingAdvanceApplicants}세대 (사전청약 포함)
                    </p>
                  </section>
                )}
                <section className="border-hub-line border-t pt-6" aria-labelledby="eligibility">
                  <h2 id="eligibility" className="text-2xl font-bold tracking-tight">
                    신청 자격
                  </h2>
                  <p className="mt-3 text-sm font-semibold">판정 기준일 {eligibilityAsOf}</p>
                  <p className="text-hub-muted mt-2 max-w-3xl text-sm leading-6">
                    {eligibility.summary}
                  </p>
                  <a
                    href={`${source.pdfUrl}#page=${eligibility.sourcePage}`}
                    className="text-hub-accent mt-2 inline-block text-sm underline underline-offset-4"
                  >
                    자격 근거 · 원문 {eligibility.sourcePage}쪽
                  </a>
                </section>
                {matchControl}
                {benefitControl}
                <HousingNoticeSelection notice={notice} />
              </div>
            </div>
          </div>
        </article>
      </div>
    </main>
  );
}
