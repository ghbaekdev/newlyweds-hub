'use client';

import regions from '@/data/regions.json';
import { useState } from 'react';

import {
  desiredDistricts,
  toDesiredRegions,
} from '@/entities/household-profiles/lib/desiredRegions';

import Button from '@/shared/ui/Button';
import FieldSet, { FieldLegend } from '@/shared/ui/FieldSet';
import Label from '@/shared/ui/Label';
import Select, { SelectItem } from '@/shared/ui/Select';

const provinces = Object.keys(regions).sort((a, b) => a.localeCompare(b, 'ko'));

type DesiredRegionFieldsProps = { initialRegions: string[] };

/** 시·도를 고르고, 도처럼 시·군으로 나뉘면 시·군까지 고를 수 있다. 구는 고르지 않는다. */
export default function DesiredRegionFields({ initialRegions }: DesiredRegionFieldsProps) {
  const [selected, setSelected] = useState(() => toDesiredRegions(initialRegions));
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const districts = desiredDistricts(province);
  const region = district ? `${province}|${district}` : province;

  return (
    <FieldSet className="grid gap-3">
      <FieldLegend className="sr-only">희망 지역</FieldLegend>
      <div className="grid gap-3">
        <div className="grid min-w-0 auto-cols-fr grid-flow-col gap-3">
          <Label className="grid gap-2 text-[0.9375rem] font-semibold">
            시·도
            <Select
              aria-label="시·도"
              value={province}
              onValueChange={(value) => {
                setProvince(value);
                setDistrict('');
              }}
            >
              <SelectItem value="">선택 안 함</SelectItem>
              {provinces.map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </Select>
          </Label>
          {districts.length > 0 && (
            <Label className="grid gap-2 text-[0.9375rem] font-semibold">
              시·군
              <Select aria-label="시·군" value={district} onValueChange={setDistrict}>
                <SelectItem value="">시·도 전체</SelectItem>
                {districts.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </Select>
            </Label>
          )}
        </div>
        <Button
          type="button"
          onClick={() => setSelected((current) => [...current, region])}
          disabled={!province || selected.includes(region)}
          variant="secondary"
          className="disabled:text-hub-muted min-h-13 w-full rounded-xl px-3 font-semibold enabled:cursor-pointer disabled:opacity-60"
        >
          지역 추가
        </Button>
      </div>
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="선택한 희망 지역">
          {selected.map((region) => {
            const [province, district] = region.split('|');
            const label = district ? `${province} ${district}` : province;
            return (
              <li
                key={region}
                className="bg-hub-filter-blue-surface text-hub-blue-ink inline-flex items-center gap-1 rounded-[0.625rem] pl-3.5 text-sm font-semibold"
              >
                <input type="hidden" name="desired_regions" value={region} />
                {label}
                <Button
                  type="button"
                  aria-label={`${label} 삭제`}
                  className="hover:bg-hub-filter-blue-hover min-h-11 min-w-11 cursor-pointer rounded-r-[0.625rem] text-base"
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
