import type { ReactNode } from 'react';

type Props = {
  /** 목차에서 이동할 섹션의 id. 제목 id는 `${id}-heading`이 된다. */
  id: string;
  title: string;
  /** 본문 순서. 1이면 파란 01로 보인다. */
  number?: number;
  /** 제목 옆에 놓는 링크나 요약 */
  aside?: ReactNode;
  children: ReactNode;
};

/** 상세 화면의 섹션 하나를 담는 흰 카드 */
export default function DetailCard({ id, title, number, aside, children }: Props) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="hub-card hub-card-body scroll-mt-4"
    >
      <div className="flex min-h-8 flex-wrap items-baseline gap-x-3">
        <h2 id={`${id}-heading`} className="text-lg font-bold tracking-tight sm:text-xl">
          {number !== undefined && (
            <span className="text-primary mr-2 tabular-nums">
              {String(number).padStart(2, '0')}
            </span>
          )}
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
