'use client';

import regions from '@/data/regions.json';
import { useState } from 'react';

import { toDesiredProvinces } from '@/entities/household-profiles/lib/desiredProvinces';

import Button from '@/shared/ui/Button';
import FieldSet, { FieldLegend } from '@/shared/ui/FieldSet';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

const provinces = Object.keys(regions).sort((a, b) => a.localeCompare(b, 'ko'));

type DesiredRegionFieldsProps = { initialRegions: string[] };

export default function DesiredRegionFields({ initialRegions }: DesiredRegionFieldsProps) {
  const [selected, setSelected] = useState(() => toDesiredProvinces(initialRegions));
  const [region, setRegion] = useState('');

  return (
    <FieldSet className="grid gap-3">
      <FieldLegend className="sr-only">희망 지역</FieldLegend>
      <div className="flex flex-wrap items-end gap-2">
        <Label className="grid min-w-0 flex-1 gap-1.5 text-sm font-medium">
          시·도
          <Select aria-label="시·도" value={region} onValueChange={setRegion}>
            <SelectItem value="">선택 안 함</SelectItem>
            {provinces.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </Select>
        </Label>
        <Button
          type="button"
          onClick={() => setSelected((current) => [...current, region])}
          disabled={!region || selected.includes(region)}
          variant="secondary"
          className="disabled:text-hub-muted min-h-11 rounded-md px-3 text-sm font-semibold disabled:opacity-60"
        >
          지역 추가
        </Button>
      </div>
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="선택한 희망 지역">
          {selected.map((region) => {
            const label = region;
            return (
              <li
                key={region}
                className="bg-hub-soft inline-flex items-center gap-2 rounded-md pl-3 text-sm"
              >
                <input type="hidden" name="desired_regions" value={region} />
                {label}
                <Button
                  type="button"
                  aria-label={`${label} 삭제`}
                  className="hover:bg-hub-line min-h-11 min-w-11 rounded-r-md text-base"
                  onClick={() =>
                    setSelected((current) => current.filter((value) => value !== region))
                  }
                >
                  ×
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </FieldSet>
  );
}
