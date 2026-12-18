'use client';

import { useSearchParams } from 'next/navigation';
import { Tabs } from 'radix-ui';
import type { ReactNode } from 'react';

type Props = {
  account: ReactNode;
  savedNotices: ReactNode;
  alerts: ReactNode;
  calendar: ReactNode;
  savedCount?: number;
};

/** 주소의 `tab` 값. 여러 건을 묶은 알림이 관심 공고 탭을 바로 연다. */
const MyPageTab = {
  ACCOUNT: 'account',
  SAVED: 'saved',
  ALERTS: 'alerts',
  CALENDAR: 'calendar',
} as const;
const tabs: string[] = Object.values(MyPageTab);

const tabClass =
  'text-hub-muted hover:text-hub-ink data-[state=active]:border-hub-ink data-[state=active]:text-hub-ink -mb-px flex min-h-12 items-center gap-1.5 border-b-2 border-transparent px-2.5 font-semibold focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring';

export default function MyPageTabs({ account, savedNotices, alerts, calendar, savedCount }: Props) {
  const requested = useSearchParams().get('tab');
  const initial = requested !== null && tabs.includes(requested) ? requested : MyPageTab.ACCOUNT;
  return (
    // 마이페이지를 보다가 알림을 눌러 주소만 바뀌어도 그 탭을 연다.
    <Tabs.Root key={initial} defaultValue={initial} className="mt-6">
      <Tabs.List
        aria-label="마이페이지 메뉴"
        className="border-hub-line -mx-5 flex gap-1 border-b px-5 sm:mx-0 sm:px-0"
      >
        <Tabs.Trigger className={tabClass} value={MyPageTab.ACCOUNT}>
          내 조건
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value={MyPageTab.SAVED}>
          관심 공고
          {!!savedCount && (
            <span className="text-hub-muted text-sm font-medium tabular-nums">{savedCount}</span>
          )}
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value={MyPageTab.ALERTS}>
          알림
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value={MyPageTab.CALENDAR}>
          캘린더 연결
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content
        forceMount
        value={MyPageTab.ACCOUNT}
        className="mt-6 grid gap-10 data-[state=inactive]:hidden"
      >
        {account}
      </Tabs.Content>
      <Tabs.Content
        forceMount
        value={MyPageTab.SAVED}
        className="mt-2 data-[state=inactive]:hidden"
      >
        {savedNotices}
      </Tabs.Content>
      <Tabs.Content
        forceMount
        value={MyPageTab.ALERTS}
        className="mt-6 data-[state=inactive]:hidden"
      >
        {alerts}
      </Tabs.Content>
      <Tabs.Content
        forceMount
        value={MyPageTab.CALENDAR}
        className="mt-6 data-[state=inactive]:hidden"
      >
        {calendar}
      </Tabs.Content>
    </Tabs.Root>
  );
}
