'use client';

import { Tabs } from 'radix-ui';
import type { ReactNode } from 'react';

type Props = { account: ReactNode; savedNotices: ReactNode; savedCount?: number };

const tabClass =
  'text-hub-muted hover:text-hub-ink data-[state=active]:border-hub-ink data-[state=active]:text-hub-ink -mb-px flex min-h-12 items-center gap-1.5 border-b-2 border-transparent px-2.5 font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export default function MyPageTabs({ account, savedNotices, savedCount }: Props) {
  return (
    <Tabs.Root defaultValue="account" className="mt-6">
      <Tabs.List
        aria-label="마이페이지 메뉴"
        className="border-hub-line -mx-5 flex gap-1 border-b px-5 sm:mx-0 sm:px-0"
      >
        <Tabs.Trigger className={tabClass} value="account">
          내 조건
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value="saved">
          관심 공고
          {!!savedCount && (
            <span className="text-hub-muted text-sm font-medium tabular-nums">{savedCount}</span>
          )}
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content
        forceMount
        value="account"
        className="mt-6 grid gap-10 data-[state=inactive]:hidden"
      >
        {account}
      </Tabs.Content>
      <Tabs.Content forceMount value="saved" className="mt-2 data-[state=inactive]:hidden">
        {savedNotices}
      </Tabs.Content>
    </Tabs.Root>
  );
}
