'use client';

import { Tabs } from 'radix-ui';
import type { ReactNode } from 'react';

type Props = { account: ReactNode; savedNotices: ReactNode; savedCount?: number };

const tabClass =
  'text-hub-muted hover:bg-hub-row-hover data-[state=active]:border-hub-accent data-[state=active]:text-hub-accent flex min-h-12 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export default function MyPageTabs({ account, savedNotices, savedCount }: Props) {
  return (
    <Tabs.Root defaultValue="account" className="mt-5">
      <Tabs.List
        aria-label="마이페이지 메뉴"
        className="border-hub-line flex flex-wrap gap-2 border-b"
      >
        <Tabs.Trigger className={tabClass} value="account">
          내 정보
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value="saved">
          관심 공고
          {!!savedCount && (
            <span className="text-hub-muted text-sm tabular-nums">{savedCount}</span>
          )}
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content
        forceMount
        value="account"
        className="mt-6 space-y-8 data-[state=inactive]:hidden"
      >
        {account}
      </Tabs.Content>
      <Tabs.Content forceMount value="saved" className="mt-6 data-[state=inactive]:hidden">
        {savedNotices}
      </Tabs.Content>
    </Tabs.Root>
  );
}
