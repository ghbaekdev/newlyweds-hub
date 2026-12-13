import { RotateCcw } from 'lucide-react';

import { cn } from '@/shared/lib/cn';

import Button from './Button';

type Props = { onClick: () => void; className?: string };

/** 필터 칩 옆에 두는 초기화 버튼. 칩과 구분되게 배경 없이, 동작임이 보이게 아이콘을 붙인다. */
export default function FilterResetButton({ onClick, className }: Props) {
  return (
    <Button
      type="button"
      variant="reset"
      onClick={onClick}
      className={cn(
        'text-hub-muted hover:text-hub-ink inline-flex items-center gap-1.5 rounded-[7px] px-2 text-sm hover:no-underline',
        className,
      )}
    >
      <RotateCcw aria-hidden="true" className="size-3.5 shrink-0" />
      필터 초기화
    </Button>
  );
}
