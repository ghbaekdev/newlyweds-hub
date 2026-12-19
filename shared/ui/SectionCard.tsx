import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';

type Props = {
  /** 제목 요소의 id. 섹션 이름으로 읽힌다. */
  id: string;
  title: string;
  /** 제목 옆에 파란 숫자로 붙는 건수 */
  count?: number;
  /** 숫자 뒤에 보이는 단위. 없으면 낭독기에만 '건'으로 읽힌다. */
  unit?: string;
  /** 제목 줄 오른쪽에 놓는 링크 */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
};

/** 회색 바탕 위에 놓는 흰 카드 한 장. 제목 줄 아래에 목록이나 내용을 담는다. */
export default function SectionCard({
  id,
  title,
  count,
  unit,
  action,
  children,
  className,
}: Props) {
  return (
    <section
      aria-labelledby={id}
      className={cn('hub-card px-5 pt-5 pb-2 sm:px-3 sm:pt-6 sm:pb-3', className)}
    >
      <div className="flex min-h-11 items-center justify-between gap-3 sm:px-5">
        <h2 id={id} className="shrink-0 text-lg font-bold tracking-tight sm:text-xl">
          {title}
          {count !== undefined && (
            <span className="text-primary ml-1.5 tabular-nums" aria-live="polite">
              {count}
              {unit ?? <span className="sr-only">건</span>}
            </span>
          )}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
