import type { ReactNode } from 'react';

type Props = { children: ReactNode };

/**
 * 내 조건 입력 화면의 앱 같은 틀. 넓은 화면에서도 휴대폰 폭 한 장으로 보인다.
 * 머리줄(뒤로 가기·진행률)과 하단 버튼은 폼이 그린다.
 */
export default function HouseholdConditionsView({ children }: Props) {
  return (
    <main className="hub-page md:bg-hub-filter-surface flex flex-col">
      <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-1 flex-col bg-white px-5 md:shadow-[0_0_0_1px_var(--color-hub-line)]">
        {children}
      </div>
    </main>
  );
}
