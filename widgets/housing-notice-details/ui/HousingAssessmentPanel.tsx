import { Check, ChevronRight, CircleHelp, X } from 'lucide-react';
import Link from 'next/link';

import { AssessmentStatus } from '@/entities/housing-notices/model/housingNotice';
import type { HousingAssessment } from '@/entities/housing-notices/model/housingNotice';

import DetailCard from '@/shared/ui/DetailCard';

type Props = {
  /** 저장한 조건이 없으면 null */
  assessment: HousingAssessment | null;
  conditionPath: string;
  /** 로그인했으면 null. 로그인하지 않았으면 조건이 이 브라우저에만 담겨 있다. */
  loginHref: string | null;
};

const statusIcons = {
  [AssessmentStatus.ELIGIBLE]: <Check className="text-hub-accent size-4" aria-hidden="true" />,
  [AssessmentStatus.UNKNOWN]: <CircleHelp className="text-hub-muted size-4" aria-hidden="true" />,
  [AssessmentStatus.INELIGIBLE]: <X className="size-4 text-red-700" aria-hidden="true" />,
};

export default function HousingAssessmentPanel({ assessment, conditionPath, loginHref }: Props) {
  return (
    <>
      <DetailCard id="housing-match" title="내 조건과 비교">
        {!assessment ? (
          <p className="text-hub-muted mt-2">
            {loginHref
              ? '가구 조건을 입력하면 이 공고와 바로 비교할 수 있어요. 로그인하지 않아도 돼요.'
              : '가구 조건을 저장하면 이 공고와 바로 비교할 수 있어요.'}
          </p>
        ) : !assessment.items.length ? (
          <p className="text-hub-muted mt-2">상세가 정리되면 비교할 수 있어요.</p>
        ) : (
          <>
            <p className="mt-2 font-semibold tabular-nums">
              {Object.values(AssessmentStatus)
                .map(
                  (status) =>
                    `${status} ${assessment.items.filter((item) => item.status === status).length}`,
                )
                .join(' · ')}
            </p>
            <ul className="divide-hub-canvas mt-2 divide-y">
              {assessment.items.map(({ key, label, status, reason }) => (
                <li key={key} className="grid grid-cols-[1rem_4rem_1fr] items-start gap-x-2 py-2.5">
                  <span className="mt-1">
                    {statusIcons[status]}
                    <span className="sr-only">{status}</span>
                  </span>
                  <span className="font-semibold">{label}</span>
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
            <p className="text-hub-muted mt-3 text-sm">
              {loginHref ? '입력한' : '저장한'} 조건으로 미리 확인한 결과예요. 최종 자격은
              공급기관이 판단해요.
            </p>
          </>
        )}
        <Link
          href={conditionPath}
          className="text-hub-blue-ink mt-1 inline-flex min-h-11 items-center gap-0.5 text-[0.9375rem] font-bold hover:underline"
        >
          {assessment ? '조건 수정' : '조건 입력'}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      </DetailCard>
      {loginHref && assessment && (
        <div className="bg-hub-filter-blue-surface flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-[1.25rem] px-5 py-4 sm:rounded-3xl sm:px-8 lg:flex-nowrap">
          <p className="text-sm leading-relaxed">
            지금 조건은 이 브라우저에만 담겨 있어요. 로그인하면 계정에 저장할 수 있고, 조건에 맞는
            새 공고를 알림으로 받을 수 있어요.
          </p>
          <Link
            href={loginHref}
            prefetch={false}
            className="text-hub-filter-blue inline-flex min-h-11 shrink-0 items-center text-sm font-semibold"
          >
            로그인하고 저장
          </Link>
        </div>
      )}
    </>
  );
}
