import { CalendarDays, FileText, HandCoins, House, Map as MapIcon } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';

import LoginLink from '@/features/account-sessions/ui/LoginLink';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';

import { accountPath } from '@/shared/lib/auth/returnPath';
import BrandLogo from '@/shared/ui/BrandLogo';

import NavigationLink from './NavigationLink';

const links = [
  { href: '/', label: '홈', shortLabel: '홈', Icon: House },
  { href: '/housing', label: '주택 공고', shortLabel: '공고', Icon: FileText },
  { href: '/map', label: '주택 지도', shortLabel: '지도', Icon: MapIcon },
  { href: '/calendar', label: '캘린더', shortLabel: '캘린더', Icon: CalendarDays },
  { href: '/benefits', label: '지원 혜택', shortLabel: '혜택', Icon: HandCoins },
] as const;

/** 현재 위치는 글자색과 2px 파란 선(after)으로 알린다. */
const linkClass =
  "text-hub-muted hover:bg-hub-row-hover aria-[current]:text-hub-accent after:bg-hub-accent relative flex items-center font-semibold whitespace-nowrap after:pointer-events-none after:absolute after:h-0.5 after:scale-x-0 after:content-[''] aria-[current]:after:scale-x-100 sm:min-h-16 sm:px-4 sm:text-sm sm:after:inset-x-2 sm:after:bottom-0";

/** 좁은 화면의 하단 탭. 파란 선이 위쪽에 붙는다. */
const tabClass = `${linkClass} group max-sm:h-14.5 max-sm:flex-col max-sm:justify-center max-sm:gap-0.75 max-sm:text-xs max-sm:after:-top-px max-sm:after:left-1/2 max-sm:after:-ml-3.5 max-sm:after:w-7 max-sm:focus-visible:-outline-offset-3 max-sm:motion-safe:after:transition-transform`;

const accountClass = `${linkClass} max-sm:-mr-2 max-sm:min-h-13 max-sm:px-2 max-sm:text-sm max-sm:after:inset-x-2 max-sm:after:bottom-0`;

/** 좁은 화면에서는 로고 줄만 위에 남고 메뉴는 화면 아래 탭으로 붙는다. 탭 높이는 globals.css의 --hub-tab-bar와 맞춘다. */
export default function SiteNavigation() {
  return (
    <header className="border-hub-line text-hub-ink border-b bg-white">
      <div className="hub-container flex items-center gap-x-8 sm:min-h-16">
        <Link href="/" className="flex min-h-13 items-center">
          <BrandLogo preload className="sm:h-7" />
        </Link>
        <nav
          aria-label="공통 내비게이션"
          className="max-sm:border-hub-line flex max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:grid max-sm:grid-cols-5 max-sm:border-t max-sm:bg-white max-sm:pb-[env(safe-area-inset-bottom)]"
        >
          {links.map(({ href, label, shortLabel, Icon }) => {
            const content = (
              <>
                <Icon
                  aria-hidden="true"
                  strokeWidth={1.8}
                  className="group-aria-[current]:fill-hub-filter-blue-hover size-6 sm:hidden"
                />
                <span className="sm:hidden">{shortLabel}</span>
                <span className="max-sm:hidden">{label}</span>
              </>
            );
            return (
              <Suspense
                key={href}
                fallback={
                  <Link href={href} className={tabClass}>
                    {content}
                  </Link>
                }
              >
                <NavigationLink href={href} className={tabClass}>
                  {content}
                </NavigationLink>
              </Suspense>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center">
          <Suspense fallback={<span aria-hidden="true" className="h-11 w-14 sm:w-20" />}>
            <AccountNavigation />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function AccountNavigation() {
  const account = await getCurrentAccount();
  return account ? (
    <NavigationLink href={accountPath} className={accountClass} prefetch={false}>
      마이페이지
    </NavigationLink>
  ) : (
    <LoginLink className={accountClass} />
  );
}
