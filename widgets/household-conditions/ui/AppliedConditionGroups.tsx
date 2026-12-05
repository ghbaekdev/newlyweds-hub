import Link from 'next/link';

import {
  conditionGroups,
  conditionQuestions,
  conditionSteps,
} from '@/features/household-profiles/lib/conditionDraft';
import ConditionAnswers from '@/features/household-profiles/ui/ConditionAnswers';
import DiscardConditionDraft from '@/features/household-profiles/ui/DiscardConditionDraft';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import Button from '@/shared/ui/Button';

type Props = { household: HouseholdProfile | null | undefined; draftVersion?: string | null };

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
    <div className="mt-4 grid gap-4">
      {draftVersion ? (
        <div className="border-hub-line grid gap-2 rounded-lg border p-3">
          <p className="font-semibold">작성 중인 초안이 있어요</p>
          <div className="flex flex-wrap items-start gap-2">
            <Button asChild variant="primary" className="min-h-11">
              <Link href="/my-page/conditions">이어서 입력</Link>
            </Button>
            <DiscardConditionDraft key={draftVersion} version={draftVersion} />
          </div>
        </div>
      ) : (
        <Button asChild variant="primary" className="min-h-11 justify-self-start">
          <Link href="/my-page/conditions">{household ? '조건 전체 편집' : '내 조건 입력'}</Link>
        </Button>
      )}
      {draftVersion === undefined && (
        <p role="status" className="text-hub-muted text-sm">
          초안을 불러오지 못했어요.
        </p>
      )}
      {conditionGroups.map(({ title, steps }) => (
        <section key={title} className="border-hub-line rounded-lg border p-3 sm:p-4">
          <h3 className="mb-3 font-semibold">{title}</h3>
          <div className="grid gap-2">
            {steps
              .filter((step) => available.includes(step))
              .map((step) => (
                <div key={step}>
                  <Link
                    href={`/my-page/conditions?item=${step}`}
                    className="text-hub-accent inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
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
