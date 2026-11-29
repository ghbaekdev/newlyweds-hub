'use client';

import * as m from 'motion/react-m';
import { Bookmark, UserRound } from 'lucide-react';
import { Tabs } from 'radix-ui';
import { type ReactNode, useState } from 'react';

type Props = { account: ReactNode; savedNotices: ReactNode; savedCount?: number };

const tabClass =
  'text-hub-muted hover:text-hub-accent data-[state=active]:text-hub-accent relative flex min-h-12 items-center justify-center gap-2 whitespace-nowrap px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-ring sm:px-5';

export default function MyPageTabs({ account, savedNotices, savedCount }: Props) {
  const [tab, setTab] = useState('account');

  return (
    <Tabs.Root value={tab} onValueChange={setTab} className="mt-5">
      <Tabs.List aria-label="마이페이지 메뉴" className="border-hub-line flex gap-2 border-b">
        <Tabs.Trigger className={tabClass} value="account">
          {tab === 'account' && (
            <m.span
              aria-hidden="true"
              layoutId="account-active-tab"
              className="bg-hub-accent pointer-events-none absolute inset-x-0 -bottom-px h-0.5 rounded-full"
            />
          )}
          <UserRound size={17} aria-hidden="true" />내 정보
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value="saved">
          {tab === 'saved' && (
            <m.span
              aria-hidden="true"
              layoutId="account-active-tab"
              className="bg-hub-accent pointer-events-none absolute inset-x-0 -bottom-px h-0.5 rounded-full"
            />
          )}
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
