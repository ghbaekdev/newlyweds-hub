import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';

type Props = {
  /** 무엇을 보여주는 예시인지. 화면에도 그대로 보인다. */
  caption: string;
  className?: string;
  children: ReactNode;
};

/** 실제 화면의 일부를 옮긴 예시. 누를 수 있는 것을 넣지 않는다. */
export default function SampleFigure({ caption, className, children }: Props) {
  return (
    <figure className="min-w-0">
      <div className={cn('bg-hub-filter-surface rounded-2xl p-3.5 sm:p-5', className)}>
        {children}
      </div>
      <figcaption className="text-hub-muted mt-3 text-[0.8125rem]">{caption}</figcaption>
    </figure>
  );
}
