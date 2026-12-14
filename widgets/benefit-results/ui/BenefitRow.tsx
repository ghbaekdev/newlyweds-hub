import { ChevronDown } from 'lucide-react';

import { audienceRelevance, isForAudience } from '@/entities/benefits/lib/benefitAudience';
import {
  BenefitAudience,
  BenefitAudienceLabel,
  BenefitLevel,
  BenefitRelevance,
  BenefitCategoryLabel as CATEGORY,
  DeadlineTypeLabel as DEADLINE,
  DeadlineType,
  IncomeKind,
  EligibilityScopeLabel as SCOPE,
  BenefitTagLabel as TAG,
} from '@/entities/benefits/model/types';
import type { Benefit, EligibilityScope as Scope } from '@/entities/benefits/model/types';

import Badge from '@/shared/ui/Badge';
import Collapsible, { CollapsibleContent, CollapsibleTrigger } from '@/shared/ui/Collapsible';

type BenefitRowProps = { benefit: Benefit; audience: BenefitAudience | null };
type RowProps = { k: string; v?: string | null };

const won = (n: number) =>
  n >= 100_000_000
    ? `${(n / 100_000_000).toLocaleString(undefined, { maximumFractionDigits: 1 })}억원`
    : `${Math.round(n / 10_000).toLocaleString()}만원`;

/** 지원 혜택 목록의 한 줄. 펼치면 조건·기관·신청 방법을 보여준다. */
export default function BenefitRow({ benefit: b, audience }: BenefitRowProps) {
  const region =
    b.level === BenefitLevel.NATIONAL ? '전국' : [b.sido, b.sigungu].filter(Boolean).join(' ');
  const scope = (s: Scope | null) => (s ? ` (${SCOPE[s]})` : '');
  const income =
    b.income_kind === IncomeKind.MEDIAN_PCT && b.income_max_median_pct
      ? `중위소득 ${b.income_max_median_pct}% 이하`
      : b.income_kind === IncomeKind.ANNUAL_KRW && b.income_max_annual_krw
        ? `연소득 ${won(b.income_max_annual_krw)} 이하`
        : b.income_kind === IncomeKind.OTHER
          ? '소득기준 있음'
          : null;
  const audienceBadge =
    audience === null
      ? Object.values(BenefitAudience)
          .filter((target) => isForAudience(b, target))
          .map((target) => BenefitAudienceLabel[target])
          .join(' · ')
      : audienceRelevance(b, audience) === BenefitRelevance.INCLUDES &&
        `${BenefitAudienceLabel[audience]} 포함 일반`;
  const deadline =
    b.deadline_type === DeadlineType.PERIOD && (b.apply_start || b.apply_end)
      ? `${b.apply_start ?? ''} ~ ${b.apply_end ?? ''}`
      : DEADLINE[b.deadline_type ?? DeadlineType.UNKNOWN];

  return (
    <li id={`benefit-${b.service_id}`} className="target:bg-hub-soft scroll-mt-4">
      <Collapsible className="group">
        <CollapsibleTrigger className="hub-row hover:bg-hub-row-hover focus-visible:bg-hub-row-hover focus-visible:outline-ring group/trigger grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 py-4 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 motion-safe:transition-colors lg:grid-cols-[minmax(0,1fr)_minmax(9rem,12rem)_auto] lg:gap-x-5">
          <span className="grid min-w-0 gap-1.5">
            <strong className="hub-result-title">{b.name}</strong>
            <span className="text-hub-muted text-sm">
              {region || '지역 확인 필요'} · {CATEGORY[b.category] ?? b.category}
            </span>
            {audienceBadge && (
              <span className="flex">
                <Badge tone="accent">{audienceBadge}</Badge>
              </span>
            )}
          </span>
          <span className="text-hub-muted col-start-1 row-start-2 flex flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums lg:col-start-2 lg:row-start-1 lg:grid">
            {b.amount_max_krw ? (
              <strong className="text-hub-ink">최대 {won(b.amount_max_krw)}</strong>
            ) : null}
            <span>신청 {deadline}</span>
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="text-hub-muted col-start-2 row-start-1 mt-1 shrink-0 group-data-[state=open]/trigger:rotate-180 motion-safe:transition-transform lg:col-start-3"
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="hub-row grid max-w-3xl gap-4 pb-6">
            {b.summary && <p className="text-hub-muted leading-relaxed">{b.summary}</p>}
            {b.stale_suspect && (
              <p className="text-sm font-medium text-amber-900">정보 확인 필요</p>
            )}
            <dl className="text-hub-muted space-y-2 text-sm leading-relaxed">
              <Row
                k="지원 조건"
                v={[
                  b.marriage_max_years !== null && `혼인 ${b.marriage_max_years}년 이내`,
                  b.prospective_allowed && '예비부부 가능',
                  (b.age_min !== null || b.age_max !== null) &&
                    `${b.age_min ?? ''}~${b.age_max ?? ''}세${scope(b.eligibility.age?.scope ?? null)}`,
                  income,
                  b.homeless_required && '무주택',
                  b.residency_required &&
                    `거주${b.residency_min_months ? ` ${b.residency_min_months}개월+` : ''}${scope(b.residency_scope)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
              <Row
                k="분류"
                v={[...b.tags.map((tag) => TAG[tag] ?? tag), audienceBadge]
                  .filter(Boolean)
                  .join(' · ')}
              />
              <Row k="기관" v={b.org_name} />
              <Row k="금액" v={b.amount_text} />
              <Row k="거주" v={b.eligibility.residency?.text} />
              <Row
                k="혼인"
                v={[b.eligibility.marriage?.basis, b.eligibility.marriage?.prospective_text]
                  .filter(Boolean)
                  .join(' / ')}
              />
              <Row k="소득" v={b.eligibility.income?.text} />
              <Row k="주택" v={b.eligibility.housing_limits} />
              <Row k="기타" v={b.eligibility.other?.join(' · ')} />
              <Row
                k="신청"
                v={[b.application.text, b.application.method].filter(Boolean).join(' / ')}
              />
              <Row k="검수 메모" v={b.review.notes} />
            </dl>
            <div className="flex flex-wrap gap-4 text-sm">
              {b.detail_url && (
                <a
                  href={b.detail_url}
                  target="_blank"
                  rel="noreferrer"
                  className="hub-source-link flex min-h-11 items-center font-semibold"
                >
                  보조금24 원문
                </a>
              )}
              {b.application.online_url && (
                <a
                  href={b.application.online_url}
                  target="_blank"
                  rel="noreferrer"
                  className="hub-source-link flex min-h-11 items-center font-semibold"
                >
                  온라인 신청
                </a>
              )}
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

function Row({ k, v }: RowProps) {
  if (!v) return null;
  return (
    <div className="flex gap-2">
      <dt className="text-hub-ink w-16 shrink-0 font-medium">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
