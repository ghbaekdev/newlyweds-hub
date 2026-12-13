'use client';

import { motion } from 'motion/react';
import { ToggleGroup } from 'radix-ui';
import { useId } from 'react';

type ChoiceGroupProps<T extends string> = {
  label: string;
  hint?: string;
  name?: string;
  value: T | '';
  onValueChange: (value: T | '') => void;
  options: readonly { value: T; label: string }[];
};

/** 하나만 고르는 버튼 묶음. 고른 버튼을 다시 누르면 선택이 풀리고 값이 빈 문자열이 된다. */
export default function ChoiceGroup<T extends string>({
  label,
  hint,
  name,
  value,
  onValueChange,
  options,
}: ChoiceGroupProps<T>) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <p id={`${id}-label`} className="text-sm font-medium">
        {label}
      </p>
      {hint && (
        <p id={`${id}-hint`} className="text-hub-muted text-sm">
          {hint}
        </p>
      )}
      {name && <input type="hidden" name={name} value={value} />}
      <ToggleGroup.Root
        type="single"
        data-slot="choice-group"
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        value={value}
        onValueChange={(next) => onValueChange(next as T | '')}
        className="border-hub-control grid auto-cols-fr grid-flow-col gap-1 rounded-md border bg-white p-1"
      >
        {options.map((option) => (
          <ToggleGroup.Item
            key={option.value}
            value={option.value}
            className="data-[state=off]:hover:bg-hub-row-hover focus-visible:outline-ring data-[state=on]:text-hub-filter-blue relative min-h-11 cursor-pointer rounded-sm px-1 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed data-[state=on]:font-semibold"
          >
            {option.value === value && (
              // layoutDependency: 위쪽 입력이 펼쳐져 묶음이 밀릴 때는 배경이 따로 움직이지 않는다.
              <motion.span
                layoutId={`${id}-selected`}
                layoutDependency={value}
                aria-hidden="true"
                className="bg-hub-filter-blue-surface absolute inset-0 rounded-sm"
              />
            )}
            <span className="relative">{option.label}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  );
}
