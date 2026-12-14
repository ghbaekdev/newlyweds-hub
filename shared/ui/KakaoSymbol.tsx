import { cn } from '@/shared/lib/cn';

/** 카카오 로그인 가이드의 말풍선 심볼. 글자색을 따른다. */
export default function KakaoSymbol({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn('size-4', className)}
      fill="currentColor"
    >
      <path d="M12 3C6.5 3 2 6.5 2 10.8c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.5 10-7.8S17.5 3 12 3z" />
    </svg>
  );
}
