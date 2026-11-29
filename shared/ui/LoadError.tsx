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
    <div className="border-hub-line flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
      <p role="alert" className="text-hub-ink text-sm">
        {message}
      </p>
      <Button
        type="button"
        variant="reset"
        disabled={pending}
        onClick={() => startTransition(onRetry)}
      >
        {pending ? '다시 불러오는 중…' : '다시 시도'}
      </Button>
    </div>
  );
}
