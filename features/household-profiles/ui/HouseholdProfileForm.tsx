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
  const availableSteps = conditionSteps(profile);
  const [step, setStep] = useState(
    () =>
      item ??
      availableSteps.find((candidate) => candidate >= (initialDraft?.nextStep ?? 0)) ??
      reviewStep,
  );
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
        `[data-step="${step}"] input:invalid`,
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
          : 'next',
    );
  }

  const entered = conditionSummary(profile, step).filter(
    ({ value }) => value !== unenteredCondition,
  );
  const hasChanges = Object.keys(draft?.patch ?? {}).length > 0;
  return (
    <form ref={formRef} onSubmit={submit} noValidate className="mt-4">
      <FieldSet
        disabled={pending || Boolean(state?.conflict || state?.signedOut)}
        className="grid gap-5"
      >
        {item === undefined && (
          <div>
            <p className="text-hub-muted mb-2 text-sm font-semibold">
              {availableSteps.indexOf(step) + 1} / {availableSteps.length}
            </p>
            <progress
              aria-label="내 조건 입력 진행률"
              value={availableSteps.indexOf(step) + 1}
              max={availableSteps.length}
              className="accent-hub-accent h-2 w-full overflow-hidden rounded-full"
            />
          </div>
        )}
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl leading-tight font-extrabold tracking-tight text-balance sm:text-4xl"
        >
          {preview || step === reviewStep
            ? '적용할 조건을 확인해 주세요'
            : conditionQuestions[step].title}
        </h1>
        {item === undefined && step === 0 && (
          <p className="text-hub-muted text-sm">
            지역이나 예산 하나부터 적용할 수 있어요. 다음을 누르면 계정에 초안이 저장돼요.
          </p>
        )}
        {[2, 3, 4, 6, 7, 9, 10].includes(step) && !preview && (
          <p className="text-hub-muted text-sm">
            이 답변은 맞춤 혜택과 주택 공고에서 함께 사용돼요.
            {[9, 10].includes(step) &&
              ' 실제 거주지는 공고의 자격이나 우선순위에 필요할 때 사용돼요.'}
          </p>
        )}
        <div hidden={Boolean(preview)}>
          <ConditionQuestionFields key={version ?? 'initial'} profile={profile} step={step} />
        </div>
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
                className="min-h-11"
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
            <ConditionAnswers
              profile={preview?.profile ?? merged.profile}
              steps={item === undefined ? undefined : [item]}
              changes={preview?.change ?? draft?.patch}
              answeredOnly={!preview}
            />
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
        <div className="border-hub-line sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-white pt-3 pb-4">
          {item === undefined && availableSteps.indexOf(step) > 0 && (
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              onClick={() => {
                focusStep.current = true;
                setState(null);
                setClearField('');
                setStep(
                  step === reviewStep && reviewFrom !== undefined
                    ? reviewFrom
                    : availableSteps[availableSteps.indexOf(step) - 1],
                );
                setReviewFrom(undefined);
              }}
            >
              이전
            </Button>
          )}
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
          <Button
            type="submit"
            variant="primary"
            className="min-h-11"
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
                    : '다음'}
          </Button>
          {item === undefined && step !== reviewStep && (
            <>
              <Button
                type="button"
                variant="reset"
                className="min-h-11"
                onClick={() => void run('skip')}
              >
                나중에
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="min-h-11"
                onClick={() => void run('review')}
              >
                지금까지 입력 확인
              </Button>
            </>
          )}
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
  step,
}: {
  profile: HouseholdProfile | null;
  step: number;
}) {
  const [marriageStatus, setMarriageStatus] = useState<string>(profile?.marriage_status ?? '');
  const [registeredOn, setRegisteredOn] = useState(profile?.marriage_registered_on ?? '');
  const [householdSize, setHouseholdSize] = useState(String(profile?.household_size ?? ''));
  const hasPartner =
    marriageStatus === MarriageStatusChoice.MARRIED ||
    marriageStatus === MarriageStatusChoice.PROSPECTIVE;

  return (
    <div className="grid gap-3">
      {step === 1 && (
        <p className="text-hub-muted text-sm">
          예산을 모르면 비워두세요. 비용을 0원으로 제한하려면 숫자 0을 입력하세요.
        </p>
      )}
      <div data-step={0} hidden={step !== 0}>
        <DesiredRegionFields initialRegions={profile?.desired_regions ?? []} />
      </div>
      <div data-step={2} hidden={step !== 2} className="grid gap-3 [&[hidden]]:hidden">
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
      <div data-step={3} hidden={step !== 3}>
        {marriageStatus === MarriageStatusChoice.MARRIED && (
          <Label className="grid gap-1.5 text-sm font-medium">
            혼인신고일
            <Input
              name="marriage_registered_on"
              type="date"
              value={registeredOn}
              onChange={(event) => setRegisteredOn(event.target.value)}
            />
          </Label>
        )}
      </div>
      <div data-step={4} hidden={step !== 4}>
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
      <div data-step={6} hidden={step !== 6}>
        <HouseholdPersonFields
          person="applicant"
          label="신청자"
          profile={profile}
          section="finances"
        />
      </div>
      <fieldset data-step={7} hidden={step !== 7} disabled={!hasPartner}>
        <HouseholdPersonFields
          person="partner"
          label="배우자 또는 결혼 예정자"
          profile={profile}
          section="finances"
        />
      </fieldset>
      <div data-step={9} hidden={step !== 9}>
        <HouseholdPersonFields
          person="applicant"
          label="신청자 거주지"
          profile={profile}
          section="residence"
        />
      </div>
      <fieldset data-step={10} hidden={step !== 10} disabled={!hasPartner}>
        <HouseholdPersonFields
          person="partner"
          label="배우자 또는 결혼 예정자 거주지"
          profile={profile}
          section="residence"
        />
      </fieldset>
      <HousingConditionFields initial={profile?.housing_conditions} step={step} />
    </div>
  );
}
