import { cn } from '@/shared/lib/cn';

import { type ConditionPatch, conditionSteps, reviewStep } from '../lib/conditionDraft';
import { conditionSummary, unenteredCondition } from '../lib/conditionSummary';

type Props = {
  profile: ConditionPatch | null;
  steps?: readonly number[];
  changes?: ConditionPatch;
  answeredOnly?: boolean;
  highlightChanges?: boolean;
  emptyLabel?: string;
};

export default function ConditionAnswers({
  profile,
  steps = conditionSteps(profile),
  changes,
  answeredOnly,
  highlightChanges,
  emptyLabel,
}: Props) {
  const isChanged = (key: string) =>
    Object.hasOwn(changes ?? {}, key) ||
    Object.hasOwn(changes?.housing_conditions ?? {}, key) ||
    changes?.clearHousing?.some((cleared) => cleared === key);
  const answers = steps
    .filter((step) => step !== reviewStep)
    .flatMap((step) => conditionSummary(profile, step))
    .filter(({ key, value }) => {
      const changed = isChanged(key);
      return answeredOnly ? value !== unenteredCondition || changed : !changes || changed;
    });
  if (!answers.length)
    return emptyLabel ? <p className="text-hub-muted text-sm">{emptyLabel}</p> : null;
  return (
    <dl className="divide-hub-canvas divide-y text-[0.9375rem]">
      {answers.map(({ key, label, value }) => (
        <div
          key={key}
          className={cn(
            'grid grid-cols-[minmax(7rem,2fr)_minmax(0,3fr)] gap-x-4 gap-y-1 py-2.5',
            highlightChanges && isChanged(key) && 'hub-changed-answer',
          )}
        >
          <dt className="font-semibold">{label}</dt>
          <dd className="text-hub-muted wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
