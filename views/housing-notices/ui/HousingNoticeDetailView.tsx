import type { ReactNode } from 'react';

import HousingNoticeSelection from '@/widgets/housing-notice-details/ui/HousingNoticeSelection';

import type { MyhomeNoticeDetail } from '@/entities/housing-notices/model/myhomeNoticeDetails';
import { MyhomeKind } from '@/entities/housing-notices/model/types';

import HousingNoticeHeader from './HousingNoticeHeader';

type Props = {
  backLink: ReactNode;
  notice: MyhomeNoticeDetail;
  saveControl?: ReactNode;
  benefitControl?: ReactNode;
  matchControl?: ReactNode;
  publicationControl?: ReactNode;
  applicationStatus: ReactNode;
};

export default function HousingNoticeDetailView({
  notice,
  backLink,
  saveControl,
  benefitControl,
  matchControl,
  publicationControl,
  applicationStatus,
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
      <div className="hub-reading hub-page-content">
        <article>
          <HousingNoticeHeader
            backLink={backLink}
            saveControl={saveControl}
            title={title}
            metadata={`${kind === MyhomeKind.RENT ? '공공임대' : '공공분양'} · LH · ${location}`}
            status={applicationStatus}
            officialUrl={source.supplierNoticeUrl}
            pdfUrl={source.pdfUrl}
          />
          <div className="min-w-0 space-y-8">
            {matchControl}
            {reviewNote && (
              <p className="mb-6 border-l-4 border-[#b4772a] bg-[#fff3df] px-4 py-3 text-sm leading-6 text-[#623b10]">
                {reviewNote}
              </p>
            )}
            <section className="border-hub-line border-t pt-6" aria-labelledby="schedule">
              <h2 id="schedule" className="text-xl font-bold tracking-tight">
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
                className="hub-source-link text-sm"
              >
                일정 근거 · 원문 {applicationPeriods[0].sourcePage}쪽
              </a>
            </section>
            {supply && (
              <section className="border-hub-line border-t pt-6" aria-labelledby="supply">
                <h2 id="supply" className="text-xl font-bold tracking-tight">
                  공급 규모
                </h2>
                <p className="text-hub-muted mt-3 text-sm leading-6">
                  전용면적 {supply.exclusiveAreaSquareMeters}㎡ · 공공분양{' '}
                  {supply.publicSaleUnitsIncludingAdvanceApplicants}세대 (사전청약 포함)
                </p>
              </section>
            )}
            <section className="border-hub-line border-t pt-6" aria-labelledby="eligibility">
              <h2 id="eligibility" className="text-xl font-bold tracking-tight">
                신청 자격
              </h2>
              <p className="mt-3 text-sm font-semibold">판정 기준일 {eligibilityAsOf}</p>
              <p className="text-hub-muted mt-2 max-w-3xl text-sm leading-6">
                {eligibility.summary}
              </p>
              <a
                href={`${source.pdfUrl}#page=${eligibility.sourcePage}`}
                className="hub-source-link mt-2 inline-block text-sm"
              >
                자격 근거 · 원문 {eligibility.sourcePage}쪽
              </a>
            </section>
            {publicationControl}
            {benefitControl}
            <HousingNoticeSelection notice={notice} />
          </div>
        </article>
      </div>
    </main>
  );
}
