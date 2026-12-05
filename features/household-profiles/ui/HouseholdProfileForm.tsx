'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useActionState, useEffect, useRef, useState } from 'react';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import Button from '@/shared/ui/Button';
import FieldSet from '@/shared/ui/FieldSet';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

import { MarriageStatusChoice } from '../lib/parseHouseholdProfile';
import { saveHouseholdProfile } from '../model/saveHouseholdProfile';
import DesiredRegionFields from './DesiredRegionFields';
import HouseholdPersonFields from './HouseholdPersonFields';
import HousingConditionFields from './HousingConditionFields';

type HouseholdProfileFormProps = { profile: HouseholdProfile | null; afterSave?: string };

const questions = [
  '집을 어디에서 찾고 있나요?',
  '어느 정도의 임대료를 생각하고 있나요?',
  '현재 혼인 상태를 알려주세요',
  '언제 혼인신고를 했나요?',
  '함께 거주할 가구원은 몇 명인가요?',
  '자녀와 관련된 조건이 있나요?',
  '본인의 주택 소유와 소득을 알려주세요',
  '배우자나 결혼 예정자의 조건도 알려주세요',
  '세대의 주택·소득·자산을 확인할까요?',
  '현재 어디에 거주하고 있나요?',
  '배우자나 결혼 예정자는 어디에 거주하나요?',
  '추가로 해당되는 조건이 있나요?',
  '입력한 내 조건을 확인해 주세요',
] as const;
const reviewStep = questions.length - 1;

export default function HouseholdProfileForm({
  profile,
  afterSave = '/housing#my-conditions',
}: HouseholdProfileFormProps) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [review, setReview] = useState<FormData>();
  const formRef = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusStep = useRef(false);

  useEffect(() => {
    if (focusStep.current) heading.current?.focus();
  }, [step]);

  const [state, action, pending] = useActionState(
    async (previous: Awaited<ReturnType<typeof saveHouseholdProfile>>, form: FormData) => {
      try {
        const result = await saveHouseholdProfile(previous, form);
        if (result.saved) router.push(afterSave);
        return result;
      } catch {
        return { saved: false, message: '가구 조건을 저장하지 못했어요. 다시 시도해 주세요.' };
      }
    },
    { message: '', saved: false },
  );
  const [marriageStatus, setMarriageStatus] = useState<string>(profile?.marriage_status ?? '');
  const [registeredOn, setRegisteredOn] = useState(profile?.marriage_registered_on ?? '');
  const [householdSize, setHouseholdSize] = useState(String(profile?.household_size ?? ''));

  const hasPartner =
    marriageStatus === MarriageStatusChoice.MARRIED ||
    marriageStatus === MarriageStatusChoice.PROSPECTIVE;

  const availableSteps = questions.flatMap((_, index) =>
    (index === 3 && marriageStatus !== MarriageStatusChoice.MARRIED) ||
    ((index === 7 || index === 10) && !hasPartner)
      ? []
      : [index],
  );
  const position = availableSteps.indexOf(step);

  function goTo(next: number) {
    if (next === reviewStep && formRef.current) setReview(new FormData(formRef.current));
    focusStep.current = true;
    setStep(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (step !== reviewStep) {
      event.preventDefault();
      goTo(availableSteps[position + 1]);
      return;
    }

    const invalid = event.currentTarget.querySelector<HTMLInputElement | HTMLSelectElement>(
      'input:invalid, select:invalid',
    );
    if (invalid) {
      event.preventDefault();
      goTo(Number(invalid.closest<HTMLElement>('[data-step]')?.dataset.step ?? 0));
      requestAnimationFrame(() => invalid.reportValidity());
    }
  }

  const conditions = review
    ? (JSON.parse(
        String(review.get('housing_conditions') ?? '{}'),
      ) as HouseholdProfile['housing_conditions'])
    : profile?.housing_conditions;
  const regions = review ? review.getAll('desired_regions').map(String) : profile?.desired_regions;
  const summary = [
    { label: '희망 지역', value: regions?.map((item) => item.replace('|', ' ')).join(', ') },
    {
      label: '임대 예산',
      value: [conditions?.depositCapKrw, conditions?.monthlyRentCapKrw]
        .map((value, i) =>
          value == null ? '' : `${i === 0 ? '보증금' : '월세'} ${value.toLocaleString('ko-KR')}원`,
        )
        .filter(Boolean)
        .join(' · '),
    },
    {
      label: '혼인 상태',
      value:
        marriageStatus === MarriageStatusChoice.MARRIED
          ? ['혼인신고 함', registeredOn].filter(Boolean).join(' · ')
          : marriageStatus === MarriageStatusChoice.PROSPECTIVE
            ? '예비부부'
            : marriageStatus === MarriageStatusChoice.OTHER
              ? '그 외'
              : '',
    },
    { label: '가구원', value: householdSize ? `${householdSize}명` : '' },
    {
      label: '세대 월평균소득',
      value:
        conditions?.assessedHouseholdIncomeKrw == null
          ? ''
          : `${conditions.assessedHouseholdIncomeKrw.toLocaleString('ko-KR')}원`,
    },
    {
      label: '총자산',
      value:
        conditions?.totalAssetsKrw == null
          ? ''
          : `${conditions.totalAssetsKrw.toLocaleString('ko-KR')}원`,
    },
    {
      label: '세대 전원 무주택',
      value:
        conditions?.householdHomeOwnership === 'not_owned'
          ? '모두 무주택'
          : conditions?.householdHomeOwnership === 'owned'
            ? '주택 소유 세대원 있음'
            : '',
    },
    {
      label: '실제 거주지',
      value: (review
        ? [review.get('applicant_residence_province'), review.get('applicant_residence_district')]
        : [profile?.applicant_residence_province, profile?.applicant_residence_district]
      )
        .filter(Boolean)
        .join(' '),
    },
  ];

  return (
    <form ref={formRef} action={action} onSubmit={submit} noValidate className="mt-4">
      <FieldSet disabled={pending} className="grid gap-5">
        <div>
          <p className="text-hub-muted mb-2 text-sm font-semibold">
            {position + 1} / {availableSteps.length}
          </p>
          <progress
            aria-label="내 조건 입력 진행률"
            value={position + 1}
            max={availableSteps.length}
            className="accent-hub-accent h-2 w-full overflow-hidden rounded-full"
          />
        </div>
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-2xl leading-tight font-extrabold tracking-tight sm:text-4xl"
        >
          {questions[step]}
        </h1>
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
        {step === reviewStep && (
          <dl className="divide-hub-line bg-hub-soft divide-y rounded-lg px-4">
            {summary.map(({ label, value }) => (
              <div key={label} className="flex flex-wrap justify-between gap-2 py-3">
                <dt className="font-semibold">{label}</dt>
                <dd>{value || '미입력'}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="border-hub-line sticky bottom-0 flex flex-wrap items-center gap-2 border-t bg-white pt-3 pb-4">
          {position > 0 && (
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 rounded-lg px-4"
              onClick={() => goTo(availableSteps[position - 1])}
            >
              이전
            </Button>
          )}
          {step < reviewStep ? (
            <>
              <Button
                type="button"
                variant="primary"
                className="min-h-11 rounded-lg px-4"
                onClick={() => goTo(availableSteps[position + 1])}
              >
                {availableSteps[position + 1] === reviewStep ? '입력 확인' : '다음'}
              </Button>
              <Button
                type="button"
                variant="reset"
                onClick={() => goTo(availableSteps[position + 1])}
              >
                나중에
              </Button>
            </>
          ) : (
            <Button
              type="submit"
              variant="primary"
              className="min-h-11 rounded-lg px-4 font-semibold"
            >
              {pending ? '저장 중…' : '저장하고 맞춤 공고 보기'}
            </Button>
          )}
          {state.message && (
            <p
              role="status"
              className={state.saved ? 'text-hub-muted text-sm' : 'text-sm text-red-700'}
            >
              {state.message}
            </p>
          )}
        </div>
      </FieldSet>
    </form>
  );
}
