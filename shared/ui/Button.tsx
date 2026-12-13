import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';

import { cn } from '@/shared/lib/cn';

const buttonVariants = cva(
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:transition-colors',
  {
    variants: {
      variant: {
        default: '',
        primary:
          'bg-primary text-[1.0625rem] font-bold text-white hover:bg-primary-hover disabled:hover:bg-primary disabled:not-aria-busy:cursor-not-allowed disabled:not-aria-busy:opacity-50',
        secondary: 'border-hub-control text-hub-accent hover:bg-hub-row-hover border bg-white',
        reset:
          'text-hub-accent enabled:hover:bg-hub-row-hover min-h-11 cursor-pointer text-left font-semibold hover:underline',
      },
    },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** 요청을 기다리는 중. 버튼을 막고 글자 앞에 스피너를 둔다. asChild에서는 쓰지 않는다. */
    pending?: boolean;
  };

export default function Button({
  className,
  variant,
  asChild,
  pending,
  disabled,
  children,
  ...props
}: ButtonProps) {
  if (asChild) {
    // Slot은 자식 요소에 속성을 넘긴다. 자식이 무엇인지 몰라 button 속성을 그대로 둔다.
    const Child: React.ElementType = Slot.Root;
    return (
      <Child
        data-slot="button"
        className={cn(buttonVariants({ variant }), className)}
        disabled={disabled}
        {...props}
      >
        {children}
      </Child>
    );
  }
  return (
    <button
      data-slot="button"
      className={cn(
        buttonVariants({ variant }),
        pending && 'inline-flex cursor-wait items-center justify-center gap-2',
        className,
      )}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...props}
    >
      {pending && (
        <LoaderCircle aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />
      )}
      {children}
    </button>
  );
}
