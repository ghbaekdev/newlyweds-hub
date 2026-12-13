'use client';

import { useState } from 'react';

import type { HouseholdProfile } from '@/entities/household-profiles/model/types';

import FieldSet, { FieldLegend } from '@/shared/ui/FieldSet';
import Label from '@/shared/ui/Label';
import MonthPicker from '@/shared/ui/MonthPicker';

import RegionFields from './RegionFields';

type ResidenceFieldsProps = {
  person: 'applicant' | 'partner';
  label: string;
  profile: HouseholdProfile | null;
};

export default function ResidenceFields({ person, label, profile }: ResidenceFieldsProps) {
  const [province, setProvince] = useState(profile?.[`${person}_residence_province`] ?? '');
  const [district, setDistrict] = useState(profile?.[`${person}_residence_district`] ?? '');
  const [since, setSince] = useState(
    profile?.[`${person}_residence_since`]?.slice(0, 7).replace('-', '/') ?? '',
  );

  return (
    <FieldSet className="grid gap-3">
      <FieldLegend className="mb-2 text-base font-semibold">{label}</FieldLegend>
      <RegionFields
        province={province}
        district={district}
        onProvinceChange={(value) => {
          setProvince(value);
          setDistrict('');
        }}
        onDistrictChange={setDistrict}
        provinceName={`${person}_residence_province`}
        districtName={`${person}_residence_district`}
        districtPlaceholder="선택 안 함"
      />
      <div className="grid gap-1.5 text-sm font-medium">
        <Label htmlFor={`${person}-residence-month`}>연속 거주 시작 연월</Label>
        <MonthPicker
          id={`${person}-residence-month`}
          name={`${person}_residence_month`}
          label={`${label} 연속 거주 시작 연월`}
          value={since}
          onValueChange={setSince}
        />
      </div>
    </FieldSet>
  );
}
