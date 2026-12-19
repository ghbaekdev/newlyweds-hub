'use client';

import { type ReactNode, useId, useState } from 'react';

import { cn } from '@/shared/lib/cn';

type Props = {
  /** 표 본문 행 수. 미리 보여 줄 행 수 이하면 버튼을 그리지 않는다. */
  rowCount: number;
  /** 서버에서 그린 표. 행은 모두 HTML에 담고 접힌 동안 CSS로만 숨긴다. */
  children: ReactNode;
};

/** 긴 표는 앞의 5행만 보여 주고 "N개 모두 보기"로 펼친다. 행 수는 CSS 선택자와 맞춘다. */
const PREVIEW_ROWS = 5;

export default function ExpandableTable({ rowCount, children }: Props) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  if (rowCount <= PREVIEW_ROWS) return children;

  return (
    <div>
      <div id={id} className={cn(!expanded && '[&_tbody>tr:nth-child(n+6)]:hidden')}>
        {children}
      </div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded(!expanded)}
        className="bg-hub-filter-surface text-hub-ink hover:bg-hub-filter-hover focus-visible:outline-ring mt-3 min-h-12 w-full cursor-pointer rounded-xl text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 motion-safe:transition-colors"
      >
        {expanded ? '접기' : `${rowCount}개 모두 보기`}
      </button>
    </div>
  );
}
