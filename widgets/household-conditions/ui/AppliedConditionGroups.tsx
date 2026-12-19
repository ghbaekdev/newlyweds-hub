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
  'bg-primary hover:bg-primary-hover focus-visible:outline-ring mt-1 grid min-h-13 place-items-center rounded-[0.875rem] px-4 font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2';

/** 진행 카드와 묶음별 조건 카드. 넓은 화면에서 MyPageTabs의 두 칸에 나뉘어 놓인다. 줄을 누르면 그 질문만 고친다. */
export default function AppliedConditionGroups({ household, draftVersion }: Props) {
  if (household === undefined) {
    return (
      <p role="status" className="hub-card text-hub-muted p-5 text-sm sm:p-7">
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
    <>
      <h2 className="sr-only">내 조건</h2>
      <section
        id="household-conditions"
        aria-labelledby="condition-progress"
        className="hub-card grid scroll-mt-6 gap-3 p-5 sm:p-7"
      >
        <p className="text-hub-blue-ink text-sm font-bold tabular-nums">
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
          className="bg-hub-canvas h-1.5 overflow-hidden rounded-full"
        >
          <div
            className="bg-primary h-full rounded-full"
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
      {household && (
        <div className="grid gap-3 sm:gap-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {groups.map(({ title, rows }) => (
            <section key={title} aria-label={title} className="hub-card px-5 py-3 sm:px-7 sm:py-4">
              {/* 질문 하나뿐인 묶음은 줄 이름이 곧 묶음 이름이라 머리글을 생략한다. */}
              {!(rows.length === 1 && conditionQuestions[rows[0].step].label === title) && (
                <h3 className="pt-2 pb-1 font-bold">{title}</h3>
              )}
              <ul className="divide-hub-canvas divide-y">
                {rows.map(({ step, line }) => (
                  <li key={step}>
                    <Link
                      href={`/my-page/conditions?item=${step}`}
                      className="hover:bg-hub-card-hover focus-visible:outline-ring -mx-2 grid min-h-14 grid-cols-[1fr_auto] items-center gap-3 rounded-xl px-2 py-3 focus-visible:outline-2"
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold">
                          {conditionQuestions[step].label}
                        </span>
                        <span
                          className={
                            line
                              ? 'text-hub-muted block text-sm wrap-anywhere'
                              : 'text-hub-subtle block text-sm'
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
      )}
    </>
  );
}
