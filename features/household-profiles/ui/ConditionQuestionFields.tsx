'use client';

import { useState } from 'react';

import { hasPartner } from '@/entities/household-profiles/lib/hasPartner';
import type { HouseholdProfile, MarriageStatus } from '@/entities/household-profiles/model/types';

import ChoiceGroup from '@/shared/ui/ChoiceGroup';
import Input from '@/shared/ui/Input';
import Label from '@/shared/ui/Label';
import Reveal from '@/shared/ui/Reveal';

import { ConditionStep } from '../lib/conditionDraft';
import { MarriageStatusChoice } from '../lib/parseHouseholdProfile';
import DesiredRegionFields from './DesiredRegionFields';
import HousingConditionFields from './HousingConditionFields';
import ResidenceFields from './ResidenceFields';

type Props = { profile: HouseholdProfile | null; questions: readonly number[] };

const marriageOptions = [
  { value: MarriageStatusChoice.PROSPECTIVE, label: '예비부부' },
  { value: MarriageStatusChoice.MARRIED, label: '혼인신고 함' },
  { value: MarriageStatusChoice.OTHER, label: '미혼' },
] as const;

export default function ConditionQuestionFields({ profile, questions }: Props) {
  const [marriageStatus, setMarriageStatus] = useState<MarriageStatus | ''>(
    profile?.marriage_status ?? '',
  );
  const partnered = hasPartner(marriageStatus || null);

  const marriageDate = (
    <Label className="grid gap-1.5 text-sm font-medium">
      혼인신고일
      <Input
        name="marriage_registered_on"
        type="date"
        defaultValue={profile?.marriage_registered_on ?? ''}
      />
    </Label>
  );

  return (
    <div className="grid gap-6">
      {questions.includes(ConditionStep.REGION) && (
        <DesiredRegionFields initialRegions={profile?.desired_regions ?? []} />
      )}
      {questions.includes(ConditionStep.MARRIAGE) && (
        <div>
          <ChoiceGroup
            label="어떤 상황인가요?"
            name="marriage_status"
            options={marriageOptions}
            value={marriageStatus}
            onValueChange={setMarriageStatus}
          />
          <Reveal
            show={
              questions.includes(ConditionStep.MARRIAGE_DATE) &&
              marriageStatus === MarriageStatusChoice.MARRIED
            }
          >
            <div className="pt-4">{marriageDate}</div>
          </Reveal>
        </div>
      )}
      {!questions.includes(ConditionStep.MARRIAGE) &&
        questions.includes(ConditionStep.MARRIAGE_DATE) &&
        marriageDate}
      {questions.includes(ConditionStep.HOUSEHOLD) && (
        <Label className="grid gap-1.5 text-sm font-medium">
          가구원 수 (명)
          <Input
            name="household_size"
            inputMode="numeric"
            pattern="[0-9]*"
            placeholder="예: 2"
            defaultValue={profile?.household_size ?? ''}
          />
        </Label>
      )}
      {questions.includes(ConditionStep.RESIDENCE) && (
        <ResidenceFields person="applicant" label="본인 거주지" profile={profile} />
      )}
      {questions.includes(ConditionStep.PARTNER_RESIDENCE) && partnered && (
        <ResidenceFields
          person="partner"
          label="배우자 또는 결혼 예정자 거주지"
          profile={profile}
        />
      )}
      <HousingConditionFields
        initial={profile?.housing_conditions}
        questions={questions}
        hasPartner={partnered}
      />
    </div>
  );
}
