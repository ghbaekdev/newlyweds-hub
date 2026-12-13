import Link from 'next/link';
import type { ReactNode } from 'react';

type Props = { children: ReactNode };

/** 내 조건 입력 화면의 좁은 틀. 본문은 children으로 받는다. */
export default function HouseholdConditionsView({ children }: Props) {
  return (
    <main className="conditions-onboarding hub-page">
      <div className="mx-auto w-full max-w-md px-5 py-7 sm:py-12">
        <div className="mb-6 flex items-center justify-between gap-3">
          <p className="text-hub-muted text-sm font-semibold">내 조건</p>
          <Link
            href="/my-page#household-conditions"
            className="text-hub-muted flex min-h-11 items-center text-sm underline underline-offset-4"
          >
            마이페이지로
          </Link>
        </div>
        {children}
      </div>
    </main>
  );
}
