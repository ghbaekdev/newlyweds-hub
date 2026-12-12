'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';

import { loginPath } from '@/features/account-sessions/lib/loginPath';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import Button from '@/shared/ui/Button';
import FieldSet from '@/shared/ui/FieldSet';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

import {
  type ConditionDraft,
  conditionGroups,
  conditionQuestions,
  conditionSteps,
  mergeConditionProfile,
  reviewStep,
} from '../lib/conditionDraft';
import { conditionSummary, unenteredCondition } from '../lib/conditionSummary';
import { MarriageStatusChoice } from '../lib/parseHouseholdProfile';
import { updateConditionDraft } from '../model/updateConditionDraft';
import ConditionAnswers from './ConditionAnswers';
import DesiredRegionFields from './DesiredRegionFields';
import HouseholdPersonFields from './HouseholdPersonFields';
import HousingConditionFields from './HousingConditionFields';

type Props = {
  applied: HouseholdProfile | null;
  initialDraft: ConditionDraft | null;
  initialVersion: string | null;
  item?: number;
  afterSave: string;
  editPath: string;
};

type Intent = Parameters<typeof updateConditionDraft>[0]['intent'];
type Result = Awaited<ReturnType<typeof updateConditionDraft>>;

export default function HouseholdProfileForm({
  applied,
  initialDraft,
  initialVersion,
  item,
  afterSave,
  editPath,
}: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState(initialDraft);
  const [version, setVersion] = useState(initialVersion);
  const merged = mergeConditionProfile(applied, draft?.patch ?? {});
  const profile = item === undefined ? merged.profile : applied;
  const [step, setStep] = useState(() => {
    const resume = initialDraft?.nextStep ?? 0;
    return (
      item ??
      conditionGroups.find(({ steps }) => steps.some((question) => question >= resume))?.steps[0] ??
      reviewStep
    );
  });
  const groupIndex = conditionGroups.findIndex(({ steps }) => steps[0] === step);
  const group = conditionGroups[groupIndex];
  const questions: readonly number[] = item !== undefined ? [item] : (group?.steps ?? []);
  const visibleQuestions = questions.filter((question) =>
    conditionSteps(profile).includes(question),
  );
  const [editingReview, setEditingReview] = useState(false);
  const [state, setState] = useState<Result | null>(null);
  const [pending, setPending] = useState(false);
  const [clearField, setClearField] = useState('');
  const [reviewFrom, setReviewFrom] = useState<number>();
  const [preview, setPreview] = useState<
    NonNullable<Extract<Result, { error: null }>['preview']> & {
      draft: ConditionDraft | null;
      form: FormData;
    }
  >();
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);
  const retry = useRef<{ id: string; payload: string } | null>(null);

  useEffect(() => {
    if (focusStep.current) heading.current?.focus();
  }, [step, preview]);

  async function run(intent: Intent) {
    if (!formRef.current || pending) return;
    if (intent === 'next' || intent === 'review' || (intent === 'previewItem' && !clearField)) {
      const invalid = formRef.current.querySelector<HTMLInputElement>(
        '[data-step]:not([hidden]) input:invalid',
      );
      if (invalid) {
        invalid.reportValidity();
        return;
      }
    }

    const form = intent === 'applyItem' && preview ? preview.form : new FormData(formRef.current);
    if ((intent === 'clear' || intent === 'previewItem') && clearField)
      form.set('clearField', clearField);
    const payload = JSON.stringify([intent, step, [...form]]);
    const requestId = retry.current?.payload === payload ? retry.current.id : crypto.randomUUID();
    retry.current = { id: requestId, payload };

    setPending(true);
    try {
      const result = await updateConditionDraft({ intent, version, requestId, step }, form);
      setState(result);
      if (result.error !== null) return;
      retry.current = null;
      focusStep.current = true;
      if (intent === 'apply' || intent === 'applyItem' || intent === 'discard') {
        router.push(afterSave);
        return;
      }
      if (intent === 'previewItem' && result.preview) {
        setPreview({ ...result.preview, draft: result.draft, form });
        return;
      }
      if (result.version) setVersion(result.version);
      setDraft(result.draft ?? null);
      setClearField('');
      if (intent === 'review') setReviewFrom(step);
      setEditingReview(false);
      const next = intent === 'review' ? reviewStep : (result.draft?.nextStep ?? 0);
      if (next === step) requestAnimationFrame(() => heading.current?.focus());
      setStep(next);
    } catch {
      setState({ error: '조건을 저장하지 못했어요. 다시 시도해 주세요.' });
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(
      item !== undefined
        ? preview
          ? 'applyItem'
          : 'previewItem'
        : step === reviewStep
          ? 'apply'
          : editingReview
            ? 'review'
            : 'next',
    );
  }

  const entered = visibleQuestions
    .flatMap((question) => conditionSummary(profile, question))
    .filter(({ value }) => value !== unenteredCondition);
  const showStepActions = item === undefined && step !== reviewStep && !editingReview;
  const hasChanges = Object.keys(draft?.patch ?? {}).length > 0;
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-4">
      <FieldSet
        disabled={pending || Boolean(state?.conflict || state?.signedOut)}
        className="grid gap-5"
      >
        {item === undefined && (
          <div className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              {(step === reviewStep || groupIndex > 0 || editingReview) && (
                <Button
                  type="button"
                  variant="reset"
                  className="min-h-11 justify-self-start px-0"
                  onClick={() => {
                    focusStep.current = true;
                    setState(null);
                    setClearField('');
                    const previous =
                      step === reviewStep
                        ? (reviewFrom ?? conditionGroups.at(-1)?.steps[0] ?? 0)
                        : (conditionGroups[groupIndex - 1]?.steps[0] ?? 0);
                    setStep(editingReview ? reviewStep : previous);
                    setEditingReview(false);
                  }}
                >
                  {editingReview ? '‹ 입력 내용 확인' : '‹ 이전'}
                </Button>
              )}
              {showStepActions && (
                <Button
                  type="button"
                  variant="reset"
                  className="ml-auto rounded-md px-2 text-sm"
                  onClick={() => void run('review')}
                >
                  입력한 조건 확인
                </Button>
              )}
            </div>
            <div
              role="progressbar"
              aria-label="내 조건 입력 진행률"
              aria-valuemin={0}
              aria-valuenow={step === reviewStep ? conditionGroups.length + 1 : groupIndex + 1}
              aria-valuemax={conditionGroups.length + 1}
              className="bg-hub-line h-1 overflow-hidden rounded-full"
            >
              <div
                className="bg-hub-accent h-full"
                style={{
                  width: `${(100 * (step === reviewStep ? conditionGroups.length + 1 : groupIndex + 1)) / (conditionGroups.length + 1)}%`,
                }}
              />
            </div>
          </div>
        )}
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-[1.75rem] leading-tight font-bold text-balance"
        >
          {preview || step === reviewStep
            ? '적용할 조건을 확인해 주세요'
            : item === undefined
              ? group?.title
              : conditionQuestions[step].title}
        </h1>
        {item === undefined && step === 0 && (
          <p className="text-hub-muted text-sm">
            지역이나 예산 하나부터 적용할 수 있어요. 다음을 누르면 계정에 초안이 저장돼요.
          </p>
        )}
        {visibleQuestions.some((question) => [2, 3, 4, 6, 7, 9, 10].includes(question)) &&
          !preview && (
            <p className="text-hub-muted text-sm">
              이 답변은 맞춤 혜택과 주택 공고에서 함께 사용돼요.
              {[9, 10].includes(step) &&
                ' 실제 거주지는 공고의 자격이나 우선순위에 필요할 때 사용돼요.'}
            </p>
          )}
        {questions.length > 0 && (
          <div hidden={Boolean(preview)}>
            <ConditionQuestionFields
              key={`${version}:${step}`}
              profile={profile}
              questions={questions}
            />
          </div>
        )}
        {!preview && entered.length > 0 && (
          <div className="border-hub-line grid gap-2 border-t pt-3 sm:flex sm:items-end">
            <Label className="grid gap-1 text-sm">
              지울 답변
              <Select aria-label="지울 답변" value={clearField} onValueChange={setClearField}>
                <SelectItem value="">선택 안 함</SelectItem>
                {entered.map(({ key, label }) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
              </Select>
            </Label>
            {item === undefined && (
              <Button
                type="button"
                variant="secondary"
                className="disabled:border-hub-line disabled:bg-hub-soft disabled:text-hub-muted min-h-11 shrink-0 rounded-md px-3 text-sm font-semibold enabled:cursor-pointer"
                disabled={!clearField}
                onClick={() => void run('clear')}
              >
                초안에서 지우기
              </Button>
            )}
          </div>
        )}
        {(preview || step === reviewStep) && (
          <>
            {item !== undefined ? (
              <ConditionAnswers
                profile={preview?.profile ?? merged.profile}
                steps={[item]}
                changes={preview?.change}
              />
            ) : (
              conditionGroups.map(({ title, steps }) => (
                <section key={title} className="border-hub-line grid gap-2 border-b pb-3">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-semibold">{title}</h2>
                    <Button
                      type="button"
                      variant="reset"
                      aria-label={`${title} 수정`}
                      className="min-h-11"
                      onClick={() => {
                        focusStep.current = true;
                        setState(null);
                        setEditingReview(true);
                        setStep(steps[0]);
                      }}
                    >
                      수정
                    </Button>
                  </div>
                  <ConditionAnswers
                    profile={merged.profile}
                    steps={steps.filter((question) =>
                      conditionSteps(merged.profile).includes(question),
                    )}
                    changes={draft?.patch}
                    answeredOnly
                    emptyLabel="입력한 조건 없음"
                  />
                </section>
              ))
            )}
            {(preview?.excluded ?? merged.excluded).length > 0 && (
              <p role="status" className="bg-hub-soft rounded-lg p-3 text-sm">
                앞선 답변에 따라 적용에서 제외돼요.{' '}
                {(preview?.excluded ?? merged.excluded).join(', ')}
              </p>
            )}
            {preview?.draft && (
              <div className="grid gap-2">
                <h2 className="font-semibold">이어서 작성할 초안</h2>
                <ConditionAnswers
                  profile={preview.draft.patch}
                  steps={[...conditionQuestions.keys()]}
                  changes={preview.draft.patch}
                />
                {!Object.keys(preview.draft.patch).length && (
                  <p className="text-hub-muted text-sm">초안 진행 위치가 저장돼요.</p>
                )}
              </div>
            )}
          </>
        )}
        {step === reviewStep && !hasChanges && (
          <p className="text-hub-muted text-sm">이전 질문에서 적용할 조건을 입력해 주세요.</p>
        )}
        {state?.error && (
          <p role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        )}
        <div className="border-hub-line grid gap-1 border-t bg-white pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {preview && (
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              onClick={() => setPreview(undefined)}
            >
              다시 편집
            </Button>
          )}
          <div className="flex items-center gap-3">
            {showStepActions && (
              <Button
                type="button"
                variant="secondary"
                className="min-h-12 shrink-0 rounded-xl px-4 text-sm font-semibold enabled:cursor-pointer"
                onClick={() => void run('skip')}
              >
                나중에
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              className="min-h-12 w-full rounded-xl font-semibold"
              disabled={step === reviewStep && !hasChanges}
            >
              {pending
                ? '저장 중…'
                : preview
                  ? '변경사항 적용'
                  : item !== undefined
                    ? clearField
                      ? '삭제 내용 확인'
                      : '변경사항 확인'
                    : step === reviewStep
                      ? afterSave.startsWith('/housing')
                        ? '저장하고 맞춤 공고 보기'
                        : '저장하고 마이페이지로'
                      : editingReview
                        ? '수정 내용 확인'
                        : '다음'}
            </Button>
          </div>
          {pending && (
            <p role="status" className="sr-only">
              조건 저장 중
            </p>
          )}
        </div>
      </FieldSet>
      {state?.conflict && (
        <Button
          type="button"
          variant="secondary"
          className="mt-2 min-h-11"
          onClick={() => router.refresh()}
        >
          최신 조건 열기
        </Button>
      )}
      {state?.signedOut && (
        <Button asChild variant="secondary" className="mt-2 min-h-11">
          <Link href={loginPath(editPath)}>다시 로그인</Link>
        </Button>
      )}
    </form>
  );
}

function ConditionQuestionFields({
  profile,
  questions,
}: {
  profile: HouseholdProfile | null;
  questions: readonly number[];
}) {
  const [marriageStatus, setMarriageStatus] = useState<string>(profile?.marriage_status ?? '');
  const [householdSize, setHouseholdSize] = useState(String(profile?.household_size ?? ''));
  const hasPartner =
    marriageStatus === MarriageStatusChoice.MARRIED ||
    marriageStatus === MarriageStatusChoice.PROSPECTIVE;

  return (
    <div className="grid gap-5">
      <div data-step={0} hidden={!questions.includes(0)}>
        <DesiredRegionFields initialRegions={profile?.desired_regions ?? []} />
      </div>
      <div data-step={2} hidden={!questions.includes(2)} className="grid gap-3 [&[hidden]]:hidden">
        <Label className="grid gap-1.5 text-sm font-medium">
          혼인 상태
          <Select
            aria-label="혼인 상태"
            name="marriage_status"
            value={marriageStatus}
            onValueChange={setMarriageStatus}
          >
            <SelectItem value="">선택 안 함</SelectItem>
            <SelectItem value={MarriageStatusChoice.PROSPECTIVE}>예비부부</SelectItem>
            <SelectItem value={MarriageStatusChoice.MARRIED}>혼인신고 함</SelectItem>
            <SelectItem value={MarriageStatusChoice.OTHER}>그 외</SelectItem>
          </Select>
        </Label>
      </div>
      <div
        data-step={3}
        hidden={!questions.includes(3) || marriageStatus !== MarriageStatusChoice.MARRIED}
      >
        <Label className="grid gap-1.5 text-sm font-medium">
          혼인신고일
          <Input
            name="marriage_registered_on"
            type="date"
            defaultValue={profile?.marriage_registered_on ?? ''}
          />
        </Label>
      </div>
      <div data-step={4} hidden={!questions.includes(4)}>
        <Label className="grid gap-1.5 text-sm font-medium">
          가구원 수 (명)
          <Input
            name="household_size"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={householdSize}
            onChange={(event) => setHouseholdSize(event.target.value)}
          />
        </Label>
      </div>
      <div data-step={6} hidden={!questions.includes(6)}>
        <HouseholdPersonFields
          person="applicant"
          label="신청자"
          profile={profile}
          section="finances"
        />
      </div>
      <fieldset data-step={7} hidden={!questions.includes(7) || !hasPartner} disabled={!hasPartner}>
        <HouseholdPersonFields
          person="partner"
          label="배우자 또는 결혼 예정자"
          profile={profile}
          section="finances"
        />
      </fieldset>
      <div data-step={9} hidden={!questions.includes(9)}>
        <HouseholdPersonFields
          person="applicant"
          label="신청자 거주지"
          profile={profile}
          section="residence"
        />
      </div>
      <fieldset
        data-step={10}
        hidden={!questions.includes(10) || !hasPartner}
        disabled={!hasPartner}
      >
        <HouseholdPersonFields
          person="partner"
          label="배우자 또는 결혼 예정자 거주지"
          profile={profile}
          section="residence"
        />
      </fieldset>
      <HousingConditionFields
        initial={profile?.housing_conditions}
        questions={questions}
        hasPartner={hasPartner}
      />
    </div>
  );
}
