import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

import {
  conditionGroupsFor,
  conditionQuestions,
  conditionSteps,
} from '@/features/household-profiles/lib/conditionDraft';
import { conditionLine } from '@/features/household-profiles/lib/conditionSummary';
import DiscardConditionDraft from '@/features/household-profiles/ui/DiscardConditionDraft';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

type Props = { household: HouseholdProfile | null | undefined; draftVersion?: string | null };

const primaryLinkClass =
  'bg-primary hover:bg-primary-hover focus-visible:outline-ring grid min-h-12 place-items-center rounded-xl px-4 font-semibold sm:justify-self-start sm:px-8 text-white focus-visible:outline-2 focus-visible:outline-offset-2';

/** 진행 카드와 묶음별 조건 목록. 줄을 누르면 그 질문만 고친다. */
export default function AppliedConditionGroups({ household, draftVersion }: Props) {
  if (household === undefined) {
    return (
      <p role="status" className="text-hub-muted text-sm">
        적용된 조건을 불러오지 못했어요. 새로고침해 주세요.
      </p>
    );
  }
  const available = conditionSteps(household);
  const groups = conditionGroupsFor(household).map((group) => ({
    ...group,
    rows: group.steps
      .filter((step) => available.includes(step))
      .map((step) => ({ step, line: conditionLine(household, step) })),
  }));
  const filled = groups.filter(({ rows }) => rows.some(({ line }) => line !== null));
  const missing = groups.find((group) => !filled.includes(group));

  return (
    <div className="grid gap-7">
      <section
        aria-labelledby="condition-progress"
        className="bg-hub-filter-blue-surface grid gap-3 rounded-2xl p-5"
      >
        <p className="text-hub-filter-blue text-sm font-semibold tabular-nums">
          {filled.length} / {groups.length} 묶음 입력
        </p>
        <h3 id="condition-progress" className="text-lg leading-snug font-bold text-balance">
          {draftVersion
            ? '작성 중인 초안이 있어요'
            : !household
              ? '내 조건을 입력하면 맞춤 공고만 골라 볼 수 있어요'
              : missing
                ? `‘${missing.title}’까지 채우면 맞춤 공고가 더 정확해져요`
                : '모든 조건을 입력했어요'}
        </h3>
        <div
          role="progressbar"
          aria-label="내 조건 입력 진행률"
          aria-valuemin={0}
          aria-valuenow={filled.length}
          aria-valuemax={groups.length}
          className="h-1.5 overflow-hidden rounded-full bg-white"
        >
          <div
            className="bg-hub-accent h-full rounded-full"
            style={{ width: `${(100 * filled.length) / Math.max(groups.length, 1)}%` }}
          />
        </div>
        <Link href="/my-page/conditions" className={primaryLinkClass}>
          {draftVersion ? '이어서 입력' : household ? '조건 전체 편집' : '내 조건 입력'}
        </Link>
        {draftVersion && <DiscardConditionDraft key={draftVersion} version={draftVersion} />}
        {draftVersion === undefined && (
          <p role="status" className="text-hub-muted text-sm">
            초안을 불러오지 못했어요.
          </p>
        )}
      </section>
      {household &&
        groups.map(({ title, rows }) => (
          <section key={title} aria-label={title}>
            {/* 질문 하나뿐인 묶음은 줄 이름이 곧 묶음 이름이라 머리글을 생략한다. */}
            {!(rows.length === 1 && conditionQuestions[rows[0].step].label === title) && (
              <h3 className="text-hub-muted mb-1 text-sm font-semibold">{title}</h3>
            )}
            <ul className="divide-hub-line divide-y">
              {rows.map(({ step, line }) => (
                <li key={step}>
                  <Link
                    href={`/my-page/conditions?item=${step}`}
                    className="hover:bg-hub-row-hover focus-visible:outline-ring -mx-2 grid min-h-14 grid-cols-[1fr_auto] items-center gap-3 rounded-lg px-2 py-2.5 focus-visible:outline-2"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{conditionQuestions[step].label}</span>
                      <span
                        className={
                          line
                            ? 'text-hub-muted block text-sm wrap-anywhere'
                            : 'text-hub-control block text-sm'
                        }
                      >
                        {line ?? '입력 안 함'}
                      </span>
                    </span>
                    <ChevronRight aria-hidden="true" className="text-hub-control/60 size-5" />
                    <span className="sr-only">수정</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
