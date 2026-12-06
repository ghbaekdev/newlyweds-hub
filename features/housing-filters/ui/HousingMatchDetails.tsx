import Link from 'next/link';
import type { ReactNode } from 'react';

import type { getReviewedHousingRoutes } from '@/entities/housing-notices/lib/getReviewedHousingRoutes';
import { type HousingMatch, MatchStatus } from '@/entities/housing-notices/lib/matchHousingRoutes';

import Button from '@/shared/ui/Button';
import Label from '@/shared/ui/Label';

type Props = {
  action: (data: FormData) => Promise<void>;
  answers: Record<string, string | undefined>;
  returnQuery: string;
  invalidBudget: boolean;
  conditionPath: string;
  correctionNotice?: ReactNode;
  budgetStatus?: MatchStatus;
  match: HousingMatch;
  reviewed: NonNullable<ReturnType<typeof getReviewedHousingRoutes>>;
};

export default function HousingMatchDetails({
  action,
  answers,
  returnQuery,
  invalidBudget,
  conditionPath,
  correctionNotice,
  budgetStatus,
  match,
  reviewed,
}: Props) {
  const { option, route, alternatives } = match;
  const eligibility = route?.conditions.some(({ status }) => status === MatchStatus.INELIGIBLE)
    ? '입력한 자격 조건 미충족'
    : route?.conditions.some(({ status }) => status === MatchStatus.UNKNOWN)
      ? '자격 추가 확인 필요'
      : '입력한 자격 조건 충족';
  const budgetLabel =
    budgetStatus === MatchStatus.INELIGIBLE
      ? '예산 초과'
      : budgetStatus === MatchStatus.ELIGIBLE
        ? '임대 예산 충족'
        : '예산 추가 확인 필요';
  const conditions = new Map(
    reviewed.routes.flatMap(({ conditions }) =>
      conditions.map((condition) => [condition.key, condition] as const),
    ),
  );
  const reduced = conditions.get('reduced');
  if (reduced)
    conditions.set('reduced', {
      ...reduced,
      label: '수급자·지원대상 한부모가족·차상위계층 임대조건 적용 대상',
    });
  return (
    <section
      id="housing-match"
      className="border-hub-line scroll-mt-4 border-t pt-6"
      aria-labelledby="housing-match-title"
    >
      <h2 id="housing-match-title" className="text-xl font-bold">
        신청 자격과 예산
      </h2>
      <p className="mt-3 text-sm font-semibold">{match.status}</p>
      {correctionNotice}
      {invalidBudget && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          예산을 확인하려면 목록에서 원 단위의 0 이상 정수를 입력해 주세요.
        </p>
      )}
      <p className="text-hub-muted mt-1 text-sm">자격 기준일 {reviewed.asOf}</p>
      {route && (
        <div className="border-hub-line mt-4 grid gap-2 border-y py-4 text-sm">
          <p className="font-semibold">
            {match.status === MatchStatus.UNKNOWN && '확인 중인 신청 경로 · '}
            {route.label} · {route.region.replace('|', ' ')}
          </p>
          <dl className="text-hub-muted mb-2 grid grid-cols-[4rem_minmax(0,1fr)] gap-y-1">
            <dt className="font-semibold">자격</dt>
            <dd>{eligibility}</dd>
            <dt className="font-semibold">예산</dt>
            <dd>{budgetLabel}</dd>
            <dt className="font-semibold">접수</dt>
            <dd>{match.applicationStatus ?? '접수 일정 확인 필요'}</dd>
          </dl>
          <ul className="grid gap-1">
            {route.conditions.map(({ label, page, status }) => (
              <li key={label}>
                <a className="underline" href={`${reviewed.pdfUrl}#page=${page}`}>
                  {label}
                </a>{' '}
                · {status}
              </li>
            ))}
          </ul>
          <p>
            {route.period.opensOn} {route.period.opensAt} ~ {route.period.closesOn}{' '}
            {route.period.closesAt}
          </p>
          <a className="underline" href={`${reviewed.pdfUrl}#page=${route.period.sourcePage}`}>
            접수 일정 · 원문 {route.period.sourcePage}쪽
          </a>
          {option && (
            <>
              <p>
                {option.label} · {option.kind}
              </p>
              <p>
                {[
                  option.depositKrw === undefined
                    ? undefined
                    : `보증금 ${option.depositKrw.toLocaleString('ko-KR')}원`,
                  option.monthlyRentKrw === undefined
                    ? undefined
                    : `월세 ${option.monthlyRentKrw.toLocaleString('ko-KR')}원`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <a
                className="underline"
                href={option.sourceUrl ?? `${reviewed.pdfUrl}#page=${option.page}`}
              >
                {option.sourceUrl
                  ? `임대조건 별첨 · PDF 안내 ${option.page}쪽`
                  : `임대조건 · 원문 ${option.page}쪽`}
              </a>
            </>
          )}
        </div>
      )}
      {!!alternatives?.length && (
        <details className="border-hub-line mt-4 border-t pt-3 text-sm">
          <summary className="w-fit cursor-pointer font-semibold">다른 신청 경로 보기</summary>
          <ul className="divide-hub-line mt-2 divide-y">
            {alternatives.map(({ route, option }) => (
              <li key={`${route.id}-${option.id}`} className="grid gap-1 py-2">
                <p className="font-medium">
                  {route.label} · {option.label} · {option.kind}
                </p>
                <p>
                  {[
                    option.depositKrw === undefined
                      ? undefined
                      : `보증금 ${option.depositKrw.toLocaleString('ko-KR')}원`,
                    option.monthlyRentKrw === undefined
                      ? undefined
                      : `월세 ${option.monthlyRentKrw.toLocaleString('ko-KR')}원`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <a
                  className="w-fit underline"
                  href={option.sourceUrl ?? `${reviewed.pdfUrl}#page=${option.page}`}
                >
                  {option.sourceUrl ? '임대조건 별첨' : `임대조건 · 원문 ${option.page}쪽`}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {match.reasons.length > 0 && (
        <ul className="text-hub-muted mt-2 list-disc pl-5 text-sm">
          {match.reasons.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {match.status === MatchStatus.UNKNOWN && (
        <Link className="text-hub-accent mt-3 inline-block underline" href={conditionPath}>
          내 조건 수정
        </Link>
      )}
      {match.status !== MatchStatus.CLOSED && (
        <form action={action} className="border-hub-line mt-4 grid gap-3 border-t pt-4">
          <input type="hidden" name="matchVersion" value={reviewed.version} />
          <input type="hidden" name="returnQuery" value={returnQuery} />
          <Label className="flex min-h-11 items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="matchProfile"
              value="yes"
              defaultChecked={answers.matchProfile === 'yes'}
              className="accent-hub-accent mt-0.5 size-4 shrink-0"
            />
            저장한 혼인·거주 정보가 기준일에도 적용돼요
          </Label>
          <Label className="flex min-h-11 items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="profileIncome"
              value="yes"
              defaultChecked={answers.profileIncome === 'yes'}
              className="accent-hub-accent mt-0.5 size-4 shrink-0"
            />
            2인 가구이고, 저장한 두 사람의 월평균소득을 공고 기준으로 비교할 수 있어요 (공고
            기준일의 세대 소득이며, 맞벌이 판단에 쓰이는 근로·사업소득 여부와 일치)
          </Label>
          {[...conditions.values()].map(({ key, label, page, status }) => (
            <div
              key={key}
              className="border-hub-line grid gap-1 border-t pt-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto]"
            >
              <div>
                <Label htmlFor={`match-${key}`}>{label}</Label>
                {status !== MatchStatus.UNKNOWN && key !== 'reduced' && (
                  <span className="text-hub-muted ml-2 text-xs">
                    {status === MatchStatus.ELIGIBLE ? '충족' : '미충족'}
                  </span>
                )}
                <a
                  className="text-hub-muted ml-2 underline"
                  href={`${reviewed.pdfUrl}#page=${page}`}
                >
                  원문 {page}쪽
                </a>
              </div>
              <select
                id={`match-${key}`}
                name={key}
                defaultValue={answers[key] ?? ''}
                className="hub-field text-sm sm:w-auto"
              >
                <option value="">미확인</option>
                <option value="yes">해당</option>
                <option value="no">해당 없음</option>
              </select>
            </div>
          ))}
          <Button
            type="submit"
            variant="primary"
            className="min-h-11 w-fit rounded-lg px-4 text-sm font-semibold"
          >
            이 공고에 조건 적용
          </Button>
        </form>
      )}
      <Link
        className="mt-4 inline-block text-sm underline"
        href={`/housing${returnQuery ? `?${returnQuery}` : ''}`}
      >
        같은 예산으로 목록 보기
      </Link>
    </section>
  );
}
