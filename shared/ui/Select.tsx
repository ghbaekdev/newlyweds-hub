'use client';

import { CheckIcon, ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import { Select as SelectPrimitive } from 'radix-ui';
import {
  Children,
  type ComponentProps,
  isValidElement,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';

import { cn } from '@/shared/lib/cn';

type SelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
  name?: string;
  disabled?: boolean;
  className?: string;
  appearance?: 'hub' | 'custom' | 'filter';
  triggerLabel?: string;
  highlighted?: boolean;
  'aria-label': string;
  /** 폼 라이브러리와 오류 문구를 잇는 속성. 여는 버튼에 그대로 넘긴다. */
  id?: string;
  ref?: Ref<HTMLButtonElement>;
  onBlur?: () => void;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
};

// Radix reserves the empty string for its placeholder. Prefix item values so an empty filter stays selectable.
export default function Select({
  value,
  onValueChange,
  children,
  name,
  disabled,
  className,
  appearance = 'hub',
  triggerLabel,
  highlighted,
  'aria-label': accessibleName,
  ...triggerProps
}: SelectProps) {
  const selected = Children.toArray(children).find(
    (child): child is ReactElement<SelectItemProps> =>
      isValidElement<SelectItemProps>(child) &&
      child.type === SelectItem &&
      child.props.value === value,
  );

  return (
    <SelectPrimitive.Root
      value={`:${value}`}
      onValueChange={(next) => onValueChange(next.slice(1))}
      disabled={disabled}
    >
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <SelectPrimitive.Trigger
        {...triggerProps}
        data-slot="select-trigger"
        aria-label={accessibleName}
        title={
          triggerLabel && typeof selected?.props.children === 'string'
            ? selected.props.children
            : undefined
        }
        className={cn(
          'focus-visible:outline-ring flex items-center justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed',
          appearance === 'hub' && 'hub-field',
          appearance === 'filter' &&
            'bg-hub-filter-surface hover:bg-hub-filter-hover min-h-11 max-w-full gap-1 rounded-[0.625rem] px-3 text-sm font-semibold sm:gap-2 sm:px-3.5 [&_svg]:size-3',
          appearance === 'filter' &&
            highlighted &&
            'bg-hub-filter-blue-surface text-hub-filter-blue hover:bg-hub-filter-blue-hover',
          className,
        )}
      >
        <span className="min-w-0 truncate">
          <SelectPrimitive.Value data-slot="select-value">
            {triggerLabel ?? selected?.props.children}
          </SelectPrimitive.Value>
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0 opacity-60" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          data-slot="select-content"
          position="popper"
          align="start"
          sideOffset={4}
          className="border-hub-line text-hub-ink z-50 max-h-(--radix-select-content-available-height) max-w-(--radix-select-content-available-width) min-w-(--radix-select-trigger-width) overflow-hidden rounded-xl border bg-white shadow-[0_8px_24px_rgb(25_31_40/0.1)]"
        >
          <SelectPrimitive.ScrollUpButton className="flex justify-center py-1">
            <ChevronUpIcon aria-hidden="true" className="size-4" />
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="p-1">{children}</SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="flex justify-center py-1">
            <ChevronDownIcon aria-hidden="true" className="size-4" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

type SelectItemProps = ComponentProps<typeof SelectPrimitive.Item>;

export function SelectItem({ children, className, value, ...props }: SelectItemProps) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      value={`:${value}`}
      className={cn(
        'data-[highlighted]:bg-hub-soft data-[state=checked]:text-hub-accent relative flex min-h-9 cursor-default items-center rounded-lg py-1.5 pr-8 pl-2.5 text-sm outline-hidden select-none',
        className,
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute top-1/2 right-2 -translate-y-1/2">
        <CheckIcon aria-hidden="true" className="size-4" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}
