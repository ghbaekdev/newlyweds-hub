'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import Button from '@/shared/ui/Button';

type Props = { onRestart: () => void };

export default function InquiryComplete({ onRestart }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);

  // 폼이 사라지면 초점도 사라지므로 결과 제목으로 옮겨 읽어 준다.
  useEffect(() => heading.current?.focus(), []);

  return (
    <section>
      <h2 ref={heading} tabIndex={-1} className="text-xl font-bold tracking-tight outline-none">
        문의를 받았어요
      </h2>
      <p className="text-hub-muted mt-2 leading-relaxed">
        답변이 필요한 문의는 남겨 주신 이메일로 답해 드릴게요.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          asChild
          variant="primary"
          className="inline-flex min-h-13 items-center rounded-[0.875rem] px-5"
        >
          <Link href="/">홈으로</Link>
        </Button>
        <Button
          variant="secondary"
          type="button"
          onClick={onRestart}
          className="min-h-13 cursor-pointer rounded-[0.875rem] px-5 font-semibold"
        >
          다른 문의 보내기
        </Button>
      </div>
    </section>
  );
}
