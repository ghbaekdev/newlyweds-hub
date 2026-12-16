'use client';

import { type SubmitEvent, useState } from 'react';

import Button from '@/shared/ui/Button';

import { releasePushDevice } from '../model/pushDevice';

/** 구독을 지우는 요청이 늦어도 로그아웃을 막지 않는다. */
const RELEASE_TIMEOUT = 2000;

type Props = { className?: string };

/** 이 브라우저의 알림을 끄고 로그아웃한다. */
export default function SignOutButton({ className }: Props) {
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    await Promise.race([
      releasePushDevice().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, RELEASE_TIMEOUT)),
    ]);
    form.submit();
  }

  return (
    <form method="post" action="/auth/sign-out" onSubmit={handleSubmit}>
      <Button type="submit" className={className} disabled={pending}>
        로그아웃
      </Button>
    </form>
  );
}
