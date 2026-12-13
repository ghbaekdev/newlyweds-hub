import Link from 'next/link';

import {
  conditionGroupsFor,
  conditionQuestions,
  conditionSteps,
} from '@/features/household-profiles/lib/conditionDraft';
import ConditionAnswers from '@/features/household-profiles/ui/ConditionAnswers';
import DiscardConditionDraft from '@/features/household-profiles/ui/DiscardConditionDraft';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

type Props = { household: HouseholdProfile | null | undefined; draftVersion?: string | null };

const editLinkClass =
  'bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover inline-flex min-h-11 items-center justify-self-start rounded-md px-4 text-sm font-semibold';

export default function AppliedConditionGroups({ household, draftVersion }: Props) {
  if (household === undefined) {
    return (
      <p role="status" className="text-hub-muted mt-3 text-sm">
        적용된 조건을 불러오지 못했어요. 새로고침해 주세요.
      </p>
    );
  }
  const available = conditionSteps(household);
  return (
    <div className="mt-3 grid gap-6">
      {draftVersion ? (
        <div className="grid gap-2">
          <p className="font-semibold">작성 중인 초안이 있어요</p>
          <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
            <Link href="/my-page/conditions" className={editLinkClass}>
              이어서 입력
            </Link>
            <DiscardConditionDraft key={draftVersion} version={draftVersion} />
          </div>
        </div>
      ) : (
        <Link href="/my-page/conditions" className={editLinkClass}>
          {household ? '조건 전체 편집' : '내 조건 입력'}
        </Link>
      )}
      {draftVersion === undefined && (
        <p role="status" className="text-hub-muted text-sm">
          초안을 불러오지 못했어요.
        </p>
      )}
      {conditionGroupsFor(household).map(({ title, steps }) => (
        <section key={title} className="border-hub-line border-t pt-4">
          <h3 className="mb-1 text-base font-semibold">{title}</h3>
          <div className="grid gap-2">
            {steps
              .filter((step) => available.includes(step))
              .map((step) => (
                <div key={step}>
                  <Link
                    href={`/my-page/conditions?item=${step}`}
                    className="hub-source-link inline-flex min-h-11 items-center text-sm font-medium"
                  >
                    {conditionQuestions[step].label} 편집
                  </Link>
                  <ConditionAnswers profile={household} steps={[step]} />
                </div>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
