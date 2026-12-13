'use client';

import { useState } from 'react';

import type { HousingConditions } from '@/entities/household-profiles/model/types';

import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

import { budgetInputNames, ConditionStep } from '../lib/conditionDraft';
import { formatManwon } from '../lib/parseHouseholdProfile';

type Props = {
  initial?: HousingConditions | null;
  questions: readonly number[];
  hasPartner: boolean;
};

const amounts = {
  applicantBirthYear: '본인이 태어난 해 (예: 1991)',
  partnerBirthYear: '배우자 또는 결혼 예정자가 태어난 해',
  assessedHouseholdIncomeKrw: '세대 합산 월평균소득 (원)',
  totalAssetsKrw: '세대 총자산 (원)',
  vehicleValueKrw: '자동차가액 (원)',
  subscriptionPayments: '청약통장 납입 횟수',
} as const;

const answers = {
  dualIncome: '맞벌이인가요?',
  hasVehicle: '세대에 자동차가 있나요?',
  pregnant: '임신 중인가요?',
  lowIncomeEligible: '수급자나 차상위계층에 해당하나요?',
  hasHousingSubscription: '청약통장에 가입했나요?',
} as const;

export default function HousingConditionFields({ initial, questions, hasPartner }: Props) {
  const [conditions, setConditions] = useState<HousingConditions>(initial ?? {});
  const children = conditions.children ?? [];

  function amount(key: keyof typeof amounts) {
    return (
      <Label key={key} className="grid gap-1 text-sm font-medium">
        {amounts[key]}
        <Input
          type="number"
          min={key.endsWith('BirthYear') ? 1900 : 0}
          max={Number.MAX_SAFE_INTEGER}
          step={1}
          inputMode="numeric"
          value={conditions[key] ?? ''}
          onChange={(event) => {
            const value = event.currentTarget.value;
            setConditions((previous) => ({
              ...previous,
              [key]: value === '' ? undefined : Number(value),
            }));
          }}
        />
      </Label>
    );
  }

  function answer(key: keyof typeof answers) {
    const value = conditions[key];
    return (
      <Label key={key} className="grid gap-1 text-sm font-medium">
        {answers[key]}
        <Select
          aria-label={answers[key]}
          value={value === undefined ? '' : value === null ? 'unknown' : value ? 'yes' : 'no'}
          onValueChange={(choice) =>
            setConditions((previous) => ({
              ...previous,
              [key]: choice === 'unknown' ? null : choice === 'yes',
            }))
          }
        >
          <SelectItem value="" disabled>
            선택해 주세요
          </SelectItem>
          <SelectItem value="unknown">잘 모르겠어요</SelectItem>
          <SelectItem value="yes">예</SelectItem>
          <SelectItem value="no">아니요</SelectItem>
        </Select>
      </Label>
    );
  }

  return (
    <>
      <input
        type="hidden"
        name="housing_conditions"
        value={JSON.stringify({
          ...conditions,
          partnerBirthYear: hasPartner ? conditions.partnerBirthYear : undefined,
        })}
      />

      <fieldset
        data-step={ConditionStep.BUDGET}
        hidden={!questions.includes(ConditionStep.BUDGET)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">임대 예산</legend>
        <p className="text-hub-muted text-sm">
          예산을 모르면 비워두세요. 비용을 0원으로 제한하려면 숫자 0을 입력하세요.
        </p>
        <Label className="grid gap-1 text-sm font-medium">
          보증금 상한 (만원)
          <Input
            name={budgetInputNames.depositCapKrw}
            inputMode="decimal"
            defaultValue={formatManwon(initial?.depositCapKrw)}
          />
        </Label>
        <Label className="grid gap-1 text-sm font-medium">
          월세 상한 (만원)
          <Input
            name={budgetInputNames.monthlyRentCapKrw}
            inputMode="decimal"
            defaultValue={formatManwon(initial?.monthlyRentCapKrw)}
          />
        </Label>
      </fieldset>
      <div
        data-step={ConditionStep.HOUSEHOLD}
        hidden={!questions.includes(ConditionStep.HOUSEHOLD)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        {amount('applicantBirthYear')}
        {hasPartner && amount('partnerBirthYear')}
        <p className="text-hub-muted text-sm">
          공고의 나이 조건을 미리 확인하는 데 써요. 생일은 받지 않아요.
        </p>
      </div>
      <fieldset
        data-step={ConditionStep.CHILDREN}
        hidden={!questions.includes(ConditionStep.CHILDREN)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">우리 가구</legend>
        {answer('pregnant')}
        {children.map((child, index) => (
          <fieldset key={index} className="border-hub-line grid gap-2 border p-3">
            <legend className="text-sm font-medium">자녀 {index + 1}</legend>
            {(['bornOn'] as const).map((key) => (
              <Label key={key} className="grid gap-1 text-sm">
                출생 연월
                <Input
                  type="text"
                  placeholder="YYYY-MM-DD 또는 YYYY-MM"
                  pattern="[0-9]{4}-[0-9]{2}(-[0-9]{2})?"
                  value={child[key] ?? ''}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setConditions((previous) => ({
                      ...previous,
                      children: previous.children?.map((entry, i) =>
                        i === index ? { ...entry, [key]: value || null } : entry,
                      ),
                    }));
                  }}
                />
              </Label>
            ))}
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                setConditions((previous) => ({
                  ...previous,
                  children: previous.children?.filter((_, i) => i !== index),
                }))
              }
            >
              자녀 {index + 1} 삭제
            </Button>
          </fieldset>
        ))}
        {children.length === 0 && conditions.children?.length !== 0 && (
          <Button
            type="button"
            variant="secondary"
            className="min-h-11"
            onClick={() => setConditions((previous) => ({ ...previous, children: [] }))}
          >
            자녀 해당 없음
          </Button>
        )}
        {conditions.children?.length === 0 && <p className="text-sm">자녀 해당 없음</p>}
        <Button
          type="button"
          variant="secondary"
          disabled={children.length >= 30}
          onClick={() =>
            setConditions((previous) => ({
              ...previous,
              children: [...(previous.children ?? []), { bornOn: null }],
            }))
          }
        >
          자녀 추가
        </Button>
      </fieldset>
      <fieldset
        data-step={ConditionStep.INCOME}
        hidden={!questions.includes(ConditionStep.INCOME)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">주택 소유·소득</legend>
        <Label className="grid gap-1 text-sm font-medium">
          공고 기준 세대원 전원의 무주택 여부
          <Select
            aria-label="세대원 전원의 무주택 여부"
            value={conditions.householdHomeOwnership ?? ''}
            onValueChange={(value) => {
              if (value === 'owned' || value === 'not_owned' || value === 'unknown')
                setConditions((previous) => ({ ...previous, householdHomeOwnership: value }));
            }}
          >
            <SelectItem value="" disabled>
              선택해 주세요
            </SelectItem>
            <SelectItem value="unknown">잘 모르겠어요</SelectItem>
            <SelectItem value="not_owned">모두 무주택이에요</SelectItem>
            <SelectItem value="owned">주택 소유 세대원이 있어요</SelectItem>
          </Select>
        </Label>
        {amount('assessedHouseholdIncomeKrw')}
        {hasPartner && answer('dualIncome')}
      </fieldset>
      <fieldset
        data-step={ConditionStep.ASSETS}
        hidden={!questions.includes(ConditionStep.ASSETS)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">자산·자동차</legend>
        {amount('totalAssetsKrw')}
        {answer('hasVehicle')}
        {conditions.hasVehicle === true && amount('vehicleValueKrw')}
      </fieldset>
      <fieldset
        data-step={ConditionStep.EXTRA}
        hidden={!questions.includes(ConditionStep.EXTRA)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">추가 조건</legend>
        {answer('lowIncomeEligible')}
        {answer('hasHousingSubscription')}
        {conditions.hasHousingSubscription === true && amount('subscriptionPayments')}
      </fieldset>
    </>
  );
}
