'use client';

import { ChevronLeft } from 'lucide-react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useRef, useState, useTransition } from 'react';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import { loginPath } from '@/shared/lib/auth/loginPath';
import Button from '@/shared/ui/Button';
import FieldSet from '@/shared/ui/FieldSet';

import {
  type ConditionDraft,
  conditionGroupsFor,
  conditionQuestions,
  ConditionStep,
  conditionSteps,
  mergeConditionProfile,
  resumeConditionStep,
  reviewStep,
} from '../lib/conditionDraft';
import { ConditionDraftIntent } from '../model/conditionDraftIntent';
import { updateConditionDraft } from '../model/updateConditionDraft';
import ConditionAnswers from './ConditionAnswers';
import ConditionQuestionFields from './ConditionQuestionFields';
import ConditionReview, { ExcludedConditions } from './ConditionReview';
import ConditionStepPanel, { type StepDirection } from './ConditionStepPanel';

type Props = {
  applied: HouseholdProfile | null;
  initialDraft: ConditionDraft | null;
  initialVersion: string | null;
  item?: number;
  /** 첫 화면에서 뒤로 가기를 누르면 돌아갈 주소와 그 이름 */
  exitPath: string;
  exitLabel: string;
  afterSave: string;
  editPath: string;
  /** 로그인하지 않았으면 답을 계정 대신 이 브라우저에 담는다. */
  guest?: boolean;
};

type Result = Awaited<ReturnType<typeof updateConditionDraft>>;

const reviewTitle = '적용할 조건을 확인해 주세요';
const residenceSteps: number[] = [ConditionStep.RESIDENCE, ConditionStep.PARTNER_RESIDENCE];
/** 주택 공고와 맞춤 혜택이 함께 읽는 질문 */
const sharedSteps: number[] = [
  ConditionStep.MARRIAGE,
  ConditionStep.MARRIAGE_DATE,
  ConditionStep.INCOME,
  ...residenceSteps,
];

export default function HouseholdProfileForm({
  applied,
  initialDraft,
  initialVersion,
  item,
  exitPath,
  exitLabel,
  afterSave,
  editPath,
  guest = false,
}: Props) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const [draft, setDraft] = useState(initialDraft);
  const [version, setVersion] = useState(initialVersion);
  const merged = mergeConditionProfile(applied, draft?.patch ?? {});
  const profile = item === undefined ? merged.profile : applied;
  const [requestedStep, setStep] = useState(
    () => item ?? resumeConditionStep(initialDraft?.nextStep ?? 0, profile),
  );
  const groups = conditionGroupsFor(profile);
  // 답이 바뀌어 숨은 묶음을 가리키면 이어 갈 다음 묶음(없으면 확인 단계)을 연다.
  const step =
    item !== undefined ||
    requestedStep === reviewStep ||
    groups.some(({ steps }) => steps[0] === requestedStep)
      ? requestedStep
      : resumeConditionStep(requestedStep, profile);
  const groupIndex = groups.findIndex(({ steps }) => steps[0] === step);
  const group = groups[groupIndex];
  const questions: readonly number[] = item !== undefined ? [item] : (group?.steps ?? []);
  const visibleQuestions = questions.filter((question) =>
    conditionSteps(profile).includes(question),
  );
  const [direction, setDirection] = useState<StepDirection>(0);
  const [editingReview, setEditingReview] = useState(false);
  const [state, setState] = useState<Result | null>(null);
  const [pendingIntent, setPendingIntent] = useState<ConditionDraftIntent | null>(null);
  // 저장한 뒤 다음 화면이 열릴 때까지 폼을 막아 두 번 저장하지 않게 한다.
  const [navigating, startNavigation] = useTransition();
  const pending = pendingIntent !== null || navigating;
  const [reviewFrom, setReviewFrom] = useState<number>();
  const [preview, setPreview] = useState<
    NonNullable<Extract<Result, { error: null }>['preview']> & {
      draft: ConditionDraft | null;
      form: FormData;
    }
  >();
  const formRef = useRef<HTMLFormElement>(null);
  const retry = useRef<{ id: string; payload: string } | null>(null);

  function move(next: number, towards: StepDirection) {
    setState(null);
    setDirection(towards);
    setStep(next);
  }

  async function run(intent: ConditionDraftIntent) {
    if (!formRef.current || pending) return;
    if (
      intent === ConditionDraftIntent.NEXT ||
      intent === ConditionDraftIntent.REVIEW ||
      intent === ConditionDraftIntent.PREVIEW_ITEM
    ) {
      const invalid = formRef.current.querySelector<HTMLInputElement>('input:invalid');
      if (invalid) {
        invalid.reportValidity();
        return;
      }
    }

    const form =
      intent === ConditionDraftIntent.APPLY_ITEM && preview
        ? preview.form
        : new FormData(formRef.current);
    const payload = JSON.stringify([intent, step, [...form]]);
    const requestId = retry.current?.payload === payload ? retry.current.id : crypto.randomUUID();
    retry.current = { id: requestId, payload };

    setPendingIntent(intent);
    try {
      const result = await updateConditionDraft({ intent, version, requestId, step, guest }, form);
      setState(result);
      if (result.error !== null) return;
      retry.current = null;
      if (
        intent === ConditionDraftIntent.APPLY ||
        intent === ConditionDraftIntent.APPLY_ITEM ||
        intent === ConditionDraftIntent.DISCARD
      ) {
        startNavigation(() => router.push(afterSave));
        return;
      }
      if (intent === ConditionDraftIntent.PREVIEW_ITEM && result.preview) {
        setPreview({ ...result.preview, draft: result.draft, form });
        return;
      }
      if (result.version) setVersion(result.version);
      setDraft(result.draft ?? null);
      if (intent === ConditionDraftIntent.REVIEW) setReviewFrom(step);
      setEditingReview(false);
      const next =
        intent === ConditionDraftIntent.REVIEW ? reviewStep : (result.draft?.nextStep ?? 0);
      setDirection(1);
      setStep(next);
    } catch {
      setState({ error: '조건을 저장하지 못했어요. 다시 시도해 주세요.' });
    } finally {
      setPendingIntent(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(
      item !== undefined
        ? preview
          ? ConditionDraftIntent.APPLY_ITEM
          : ConditionDraftIntent.PREVIEW_ITEM
        : step === reviewStep
          ? hasChanges
            ? ConditionDraftIntent.APPLY
            : // 바꾼 답이 없으면 적용할 것이 없다. 남은 초안만 지우고 돌아간다.
              ConditionDraftIntent.DISCARD
          : editingReview
            ? ConditionDraftIntent.REVIEW
            : ConditionDraftIntent.NEXT,
    );
  }

  const hasChanges = Object.keys(draft?.patch ?? {}).length > 0;
  /** 제출 버튼(다음·확인·적용)이 보낸 요청을 기다리거나 저장 후 이동 중인지 */
  const submitting =
    navigating ||
    (pendingIntent !== null &&
      pendingIntent !== ConditionDraftIntent.SKIP &&
      pendingIntent !== ConditionDraftIntent.REVIEW);
  const showStepActions = item === undefined && step !== reviewStep && !editingReview;
  const toHousing = !afterSave.startsWith('/my-page');
  const stepCount = groups.length + 1;
  const position = step === reviewStep ? stepCount : groupIndex + 1;
  const canGoBack = item === undefined && (step === reviewStep || groupIndex > 0 || editingReview);
  const fields = (
    <>
      {visibleQuestions.some((question) => sharedSteps.includes(question)) && (
        <p className="text-hub-muted text-sm">
          이 답변은 맞춤 혜택과 주택 공고에서 함께 사용돼요.
          {visibleQuestions.some((question) => residenceSteps.includes(question)) &&
            ' 실제 거주지는 공고의 자격이나 우선순위에 필요할 때 사용돼요.'}
        </p>
      )}
      <ConditionQuestionFields profile={profile} questions={questions} />
    </>
  );
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-1 flex-col">
      <MotionConfig
        transition={reducedMotion ? { duration: 0 } : { duration: 0.25, ease: 'easeOut' }}
      >
        <FieldSet
          disabled={pending || Boolean(state?.conflict || state?.signedOut)}
          className="flex flex-1 flex-col gap-6"
        >
          <header className="sticky top-0 z-10 -mx-5 bg-white">
            <div className="flex h-14 items-center justify-between gap-2 px-2">
              {canGoBack ? (
                <Button
                  type="button"
                  variant="reset"
                  aria-label={editingReview ? '입력 내용 확인으로' : '이전 단계'}
                  className="text-hub-ink grid min-w-11 place-items-center rounded-full hover:no-underline"
                  onClick={() => {
                    const previous =
                      step === reviewStep
                        ? groups.some(({ steps }) => steps[0] === reviewFrom)
                          ? (reviewFrom ?? 0)
                          : (groups.at(-1)?.steps[0] ?? 0)
                        : (groups[groupIndex - 1]?.steps[0] ?? 0);
                    if (editingReview) move(reviewStep, 1);
                    else move(previous, -1);
                    setEditingReview(false);
                  }}
                >
                  <ChevronLeft aria-hidden="true" className="size-6" />
                </Button>
              ) : (
                <Link
                  href={exitPath}
                  aria-label={exitLabel}
                  className="text-hub-ink hover:bg-hub-row-hover focus-visible:outline-ring grid size-11 place-items-center rounded-full focus-visible:outline-2"
                >
                  <ChevronLeft aria-hidden="true" className="size-6" />
                </Link>
              )}
              {showStepActions && (
                <Button
                  type="button"
                  variant="reset"
                  className="rounded-full px-3 text-sm hover:no-underline"
                  pending={pendingIntent === ConditionDraftIntent.REVIEW}
                  onClick={() => void run(ConditionDraftIntent.REVIEW)}
                >
                  입력한 조건 확인
                </Button>
              )}
            </div>
            {item === undefined && (
              <div
                role="progressbar"
                aria-label="내 조건 입력 진행률"
                aria-valuemin={0}
                aria-valuenow={position}
                aria-valuemax={stepCount}
                className="bg-hub-soft h-0.5"
              >
                <motion.div
                  className="bg-hub-accent h-full rounded-r-full"
                  initial={false}
                  animate={{ width: `${(100 * position) / stepCount}%` }}
                />
              </div>
            )}
          </header>
          <div className="relative -mx-1 overflow-x-clip px-1 pt-2">
            {item === undefined ? (
              <AnimatePresence mode="popLayout" initial={false} custom={direction}>
                <ConditionStepPanel
                  key={step}
                  direction={direction}
                  eyebrow={`${position} / ${stepCount}`}
                  title={step === reviewStep ? reviewTitle : (group?.title ?? '')}
                >
                  {step === ConditionStep.REGION && (
                    <p className="text-hub-muted text-sm">
                      지역 하나만 골라도 적용할 수 있어요.{' '}
                      {guest
                        ? '로그인 전에는 답변을 이 브라우저에만 담아 둬요.'
                        : '다음을 누르면 계정에 초안이 저장돼요.'}
                    </p>
                  )}
                  {step === reviewStep ? (
                    <ConditionReview
                      profile={merged.profile}
                      patch={draft?.patch}
                      excluded={merged.excluded}
                      hasApplied={Boolean(applied)}
                      onEdit={(next) => {
                        setEditingReview(true);
                        move(next, -1);
                      }}
                    />
                  ) : (
                    fields
                  )}
                </ConditionStepPanel>
              </AnimatePresence>
            ) : (
              <>
                <ConditionStepPanel
                  direction={0}
                  title={conditionQuestions[item].title}
                  hidden={Boolean(preview)}
                >
                  {fields}
                </ConditionStepPanel>
                {preview && (
                  <ConditionStepPanel direction={1} title={reviewTitle}>
                    <ConditionAnswers
                      profile={preview.profile}
                      steps={[item]}
                      changes={preview.change}
                    />
                    <ExcludedConditions labels={preview.excluded} />
                    {preview.draft && (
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
                  </ConditionStepPanel>
                )}
              </>
            )}
          </div>
          {state?.error && (
            <p role="alert" className="text-sm text-red-700">
              {state.error}
            </p>
          )}
          <div className="border-hub-line sticky bottom-0 z-10 -mx-5 mt-auto grid gap-2 border-t bg-white px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {preview && (
              <Button
                type="button"
                variant="secondary"
                className="min-h-11 rounded-md px-3 text-sm font-semibold"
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
                  pending={pendingIntent === ConditionDraftIntent.SKIP}
                  onClick={() => void run(ConditionDraftIntent.SKIP)}
                >
                  나중에
                </Button>
              )}
              <Button
                type="submit"
                variant="primary"
                className="min-h-12 w-full rounded-xl"
                disabled={step === reviewStep && !hasChanges && !applied}
                pending={submitting}
              >
                {submitting
                  ? '저장 중…'
                  : preview
                    ? '변경사항 적용'
                    : item !== undefined
                      ? '변경사항 확인'
                      : step === reviewStep
                        ? !hasChanges && applied
                          ? toHousing
                            ? '변경 없이 공고로 돌아가기'
                            : '변경 없이 마이페이지로'
                          : toHousing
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
      </MotionConfig>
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
