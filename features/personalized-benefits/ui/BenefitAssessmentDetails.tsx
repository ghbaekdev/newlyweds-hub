import {
  type BenefitAssessment,
  BenefitDecision,
} from '@/entities/benefits/model/personalizedBenefits';

import Badge from '@/shared/ui/Badge';

const decisionLabels: Record<BenefitDecision, string> = {
  [BenefitDecision.MET]: '입력한 조건 충족',
  [BenefitDecision.UNMET]: '입력한 조건 미충족',
  [BenefitDecision.CHECK]: '추가 확인 필요',
  [BenefitDecision.CANDIDATE]: '관련 혜택 후보',
};

type Props = { assessment: BenefitAssessment; asOf?: string };

export default function BenefitAssessmentDetails({ assessment, asOf }: Props) {
  const { status, application, householdStatus, propertyStatus, reasons, routes } = assessment;
  const visibleRoutes = routes?.filter(
    (route) => status !== BenefitDecision.MET || route.status === BenefitDecision.MET,
  );
  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          tone={
            status === BenefitDecision.MET
              ? 'accent'
              : status === BenefitDecision.CHECK
                ? 'amber'
                : 'neutral'
          }
        >
          {decisionLabels[status]}
        </Badge>
        <span className="text-hub-muted">{application}</span>
        {asOf && <span className="text-hub-muted">신청 기준일 {asOf}</span>}
      </div>
      {householdStatus && (
        <p className="text-hub-muted">
          가구 자격 {decisionLabels[householdStatus]}
          {propertyStatus && ` · 주택 조건 ${decisionLabels[propertyStatus]}`}
        </p>
      )}
      {reasons.length > 0 && <p className="text-hub-muted">{reasons.join(' · ')}</p>}
      {!!visibleRoutes?.length && (
        <details className="text-hub-muted">
          <summary className="cursor-pointer font-medium">신청 경로별 근거</summary>
          <ul className="mt-2 space-y-2 pl-4">
            {visibleRoutes.map((route) => (
              <li key={route.label}>
                <p className="font-semibold">
                  {route.label} · {decisionLabels[route.status]}
                </p>
                <p>{route.application}</p>
                <p>{route.reasons.join(' · ')}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
