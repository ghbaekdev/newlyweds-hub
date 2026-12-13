import { cn } from '@/shared/lib/cn';

type Props = { className?: string };

/** 불러오는 동안 실제 요소 자리를 차지하는 회색 막대. 크기와 모양은 className으로 실제 요소에 맞춘다. */
export default function Skeleton({ className }: Props) {
  return (
    <div
      aria-hidden="true"
      className={cn('bg-hub-line rounded motion-safe:animate-pulse', className)}
    />
  );
}
