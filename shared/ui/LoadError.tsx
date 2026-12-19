'use client';

import { useTransition } from 'react';

import Button from './Button';

type Props = {
  message: string;
  onRetry: () => void;
};

export default function LoadError({ message, onRetry }: Props) {
  const [pending, startTransition] = useTransition();

  return (
    <div className="hub-card flex flex-wrap items-center justify-between gap-3 p-5 sm:px-8">
      <p role="alert" className="text-hub-ink flex min-w-0 items-center gap-2 text-sm">
        {message}
      </p>
      <Button
        type="button"
        variant="secondary"
        className="min-h-11 cursor-pointer rounded-xl px-4 text-sm font-semibold"
        disabled={pending}
        onClick={() => startTransition(onRetry)}
      >
        {pending ? '다시 불러오는 중…' : '다시 시도'}
      </Button>
    </div>
  );
}
