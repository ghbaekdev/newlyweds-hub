import { cn } from '@/shared/lib/cn';

/** 네이버 로그인 가이드의 N 심볼. 글자색을 따른다. */
export default function NaverSymbol({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn('size-4', className)}
      fill="currentColor"
    >
      <path d="M15.6 12.8 8.1 2H2v20h6.4V11.2L15.9 22H22V2h-6.4z" />
    </svg>
  );
}
