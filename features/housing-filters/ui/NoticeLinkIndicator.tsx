'use client';

import { ArrowRight, LoaderCircle } from 'lucide-react';
import { useLinkStatus } from 'next/link';

export default function NoticeLinkIndicator() {
  const { pending } = useLinkStatus();

  return (
    <span className="text-hub-accent shrink-0 self-center">
      {pending ? (
        <LoaderCircle
          size={16}
          className="motion-safe:animate-[spin_1s_linear_4]"
          aria-hidden="true"
        />
      ) : (
        <ArrowRight size={16} aria-hidden="true" />
      )}
      <span role="status" className="sr-only">
        {pending ? '공고를 여는 중이에요.' : ''}
      </span>
    </span>
  );
}
