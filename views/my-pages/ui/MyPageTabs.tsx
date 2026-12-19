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
  'group text-hub-muted hover:text-hub-ink data-[state=active]:bg-hub-ink focus-visible:outline-ring flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-[0.9375rem] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 data-[state=active]:font-bold data-[state=active]:text-white sm:px-4.5';

export default function MyPageTabs({ account, savedNotices, alerts, calendar, savedCount }: Props) {
  const requested = useSearchParams().get('tab');
  const initial = requested !== null && tabs.includes(requested) ? requested : MyPageTab.ACCOUNT;
  return (
    // 마이페이지를 보다가 알림을 눌러 주소만 바뀌어도 그 탭을 연다.
    <Tabs.Root key={initial} defaultValue={initial} className="mt-4 sm:mt-5">
      <Tabs.List
        aria-label="마이페이지 메뉴"
        className="-mx-4 flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0"
      >
        <Tabs.Trigger className={tabClass} value={MyPageTab.ACCOUNT}>
          내 조건
        </Tabs.Trigger>
        <Tabs.Trigger className={tabClass} value={MyPageTab.SAVED}>
          관심 공고
          {!!savedCount && (
            <span className="text-sm font-medium tabular-nums opacity-70">{savedCount}</span>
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
        className="mt-3 grid gap-3 data-[state=inactive]:hidden sm:mt-4 sm:gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[auto_1fr] lg:items-start"
      >
        {account}
      </Tabs.Content>
      <Tabs.Content
        forceMount
        value={MyPageTab.SAVED}
        className="mt-3 data-[state=inactive]:hidden sm:mt-4"
      >
        {savedNotices}
      </Tabs.Content>
      <Tabs.Content
        forceMount
        value={MyPageTab.ALERTS}
        className="mt-3 max-w-3xl data-[state=inactive]:hidden sm:mt-4"
      >
        {alerts}
      </Tabs.Content>
      <Tabs.Content
        forceMount
        value={MyPageTab.CALENDAR}
        className="mt-3 max-w-3xl data-[state=inactive]:hidden sm:mt-4"
      >
        {calendar}
      </Tabs.Content>
    </Tabs.Root>
  );
}
