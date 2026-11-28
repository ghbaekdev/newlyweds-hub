'use client';

import { Bookmark, UserRound } from 'lucide-react';
import { Tabs } from 'radix-ui';
import type { ReactNode } from 'react';

type Props = { account: ReactNode; savedNotices: ReactNode; savedCount?: number };

const tabClass =
  'text-hub-muted hover:text-hub-accent data-[state=active]:text-hub-accent data-[state=active]:border-hub-accent -mb-px flex min-h-12 items-center justify-center gap-2 whitespace-nowrap border-b-2 border-transparent px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-ring sm:px-5';

export default function MyPageTabs({ account, savedNotices, savedCount }: Props) {
  return (
    <Tabs.Root defaultValue="account" className="mt-5">
      <Tabs.List aria-label="마이페이지 메뉴" className="border-hub-line flex gap-2 border-b">
        <Tabs.Trigger className={tabClass} value="account">
          <UserRound size={17} aria-hidden="true" />내 정보
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value="saved">
          <Bookmark size={17} aria-hidden="true" />
          관심 공고
          {savedCount !== undefined && savedCount > 0 && (
            <span className="bg-hub-soft text-hub-accent rounded-full px-2 py-0.5 text-xs tabular-nums">
              {savedCount}
            </span>
          )}
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content
        forceMount
        value="account"
        className="mt-5 space-y-4 data-[state=inactive]:hidden"
      >
        {account}
      </Tabs.Content>
      <Tabs.Content forceMount value="saved" className="mt-5 data-[state=inactive]:hidden">
        {savedNotices}
      </Tabs.Content>
    </Tabs.Root>
  );
}
