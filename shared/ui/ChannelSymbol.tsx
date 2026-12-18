import type { ReactNode } from 'react';

import { cn } from '@/shared/lib/cn';

/** brand.channels의 id별 심볼. 채널을 더하면 여기에 그림도 함께 넣는다. */
const symbols: Record<string, ReactNode> = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.25" cy="6.75" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  naverBlog: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <path d="M9 16V8l6 8V8" />
    </>
  ),
};

type Props = { channelId: string; className?: string };

/** 소식 채널의 선 심볼. 글자색을 따르고, 그림이 없는 채널은 아무것도 그리지 않는다. */
export default function ChannelSymbol({ channelId, className }: Props) {
  const symbol = symbols[channelId];
  if (!symbol) return null;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn('size-5 shrink-0', className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {symbol}
    </svg>
  );
}
