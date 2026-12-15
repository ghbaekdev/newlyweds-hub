import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';

type Props = { children: ReactNode; className?: string };

/**
 * 공통 내비 없이 혼자 쓰는 앱 화면의 틀. 휴대폰에서는 화면을 꽉 채우고,
 * 넓은 화면에서는 회색 바탕 가운데에 최대 768px 한 장으로 놓인다.
 * 공통 푸터는 data-app-screen을 보고 이 화면에서 빠진다.
 */
export default function AppScreen({ children, className }: Props) {
  return (
    <main data-app-screen className="hub-page md:bg-hub-filter-surface flex flex-col">
      <div
        className={cn(
          'mx-auto flex min-h-dvh w-full max-w-3xl flex-1 flex-col bg-white px-5 md:shadow-[0_0_0_1px_var(--color-hub-line)]',
          className,
        )}
      >
        {children}
      </div>
    </main>
  );
}
