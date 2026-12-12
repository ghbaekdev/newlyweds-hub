'use client';

import { useState } from 'react';

import type { HousingConditions } from '@/entities/household-profiles/model/types';

import Button from '@/shared/ui/Button';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

import { budgetInputNames } from '../lib/conditionDraft';
import { formatIncomeManwon } from '../lib/parseHouseholdProfile';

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
  singleParent: '한부모 가구인가요?',
  supportedSingleParent: '지원대상 한부모가족에 해당하나요?',
  pregnant: '태아를 포함해 가구 조건을 확인할까요?',
  accessibleHousingEligible: '주거약자용 주택의 신청 대상인가요?',
  benefitRecipient: '수급자에 해당하나요?',
  nearPovertyEligible: '차상위계층에 해당하나요?',
  hasHousingSubscription: '청약통장에 가입했나요?',
} as const;

export default function HousingConditionFields({ initial, questions, hasPartner }: Props) {
  const [conditions, setConditions] = useState<HousingConditions>(initial ?? {});
  const children = conditions.children ?? [];
  const completedChildren = children.filter(({ bornOn, adoptedOn }) => bornOn || adoptedOn);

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
          children:
            children.length > 0
              ? completedChildren.length
                ? completedChildren
                : undefined
              : conditions.children,
        })}
      />

      <fieldset
        data-step={1}
        hidden={!questions.includes(1)}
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
            defaultValue={formatIncomeManwon(initial?.depositCapKrw)}
          />
        </Label>
        <Label className="grid gap-1 text-sm font-medium">
          월세 상한 (만원)
          <Input
            name={budgetInputNames.monthlyRentCapKrw}
            inputMode="decimal"
            defaultValue={formatIncomeManwon(initial?.monthlyRentCapKrw)}
          />
        </Label>
      </fieldset>
      <div data-step={4} hidden={!questions.includes(4)} className="grid gap-3 [&[hidden]]:hidden">
        {amount('applicantBirthYear')}
        {hasPartner && amount('partnerBirthYear')}
        <p className="text-hub-muted text-sm">
          공고의 나이 조건을 미리 확인하는 데 써요. 생일은 받지 않아요.
        </p>
      </div>
      <fieldset
        data-step={5}
        hidden={!questions.includes(5)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">우리 가구</legend>
        {answer('singleParent')}
        {answer('pregnant')}
        {children.map((child, index) => (
          <fieldset key={index} className="border-hub-line grid gap-2 border p-3">
            <legend className="text-sm font-medium">자녀 {index + 1}</legend>
            {(['bornOn', 'adoptedOn'] as const).map((key) => (
              <Label key={key} className="grid gap-1 text-sm">
                {key === 'bornOn' ? '출생일' : '입양일'}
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
              children: [...(previous.children ?? []), { bornOn: null, adoptedOn: null }],
            }))
          }
        >
          자녀 추가
        </Button>
      </fieldset>
      <fieldset
        data-step={8}
        hidden={!questions.includes(8)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">주택·소득·자산</legend>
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
        {answer('dualIncome')}
        {amount('totalAssetsKrw')}
        {answer('hasVehicle')}
        {conditions.hasVehicle === true && amount('vehicleValueKrw')}
      </fieldset>
      <fieldset
        data-step={11}
        hidden={!questions.includes(11)}
        className="grid gap-3 [&[hidden]]:hidden"
      >
        <legend className="mb-2 font-semibold">추가 조건</legend>
        {conditions.singleParent !== false && answer('supportedSingleParent')}
        {answer('accessibleHousingEligible')}
        {answer('benefitRecipient')}
        {answer('nearPovertyEligible')}
        {answer('hasHousingSubscription')}
        {conditions.hasHousingSubscription === true && amount('subscriptionPayments')}
      </fieldset>
    </>
  );
}
