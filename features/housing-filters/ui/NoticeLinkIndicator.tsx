'use client';

import { LoaderCircle } from 'lucide-react';
import { useLinkStatus } from 'next/link';

export default function NoticeLinkIndicator() {
  const { pending } = useLinkStatus();

  return (
    <span className="text-hub-accent col-start-3 row-start-1 lg:col-start-4">
      {pending ? (
        <LoaderCircle
          size={16}
          className="motion-safe:animate-[spin_1s_linear_4]"
          aria-hidden="true"
        />
      ) : (
        <span aria-hidden="true">→</span>
      )}
      <span role="status" className="sr-only">
        {pending ? '공고를 여는 중이에요.' : ''}
      </span>
    </span>
  );
}
