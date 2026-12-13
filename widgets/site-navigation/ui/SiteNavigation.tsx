import Link from 'next/link';
import { Suspense } from 'react';

import { accountPath } from '@/features/account-sessions/lib/returnPath';
import LoginLink from '@/features/account-sessions/ui/LoginLink';

import { getCurrentAccount } from '@/entities/accounts/api/getCurrentAccount';

import NavigationLink from './NavigationLink';

const links = [
  { href: '/', label: '홈' },
  { href: '/housing', label: '주택 공고' },
  { href: '/map', label: '주택 지도' },
  { href: '/benefits', label: '지원 혜택' },
] as const;

const linkClass =
  'text-hub-muted hover:bg-hub-row-hover aria-[current]:text-hub-accent relative flex min-h-11 items-center px-2.5 text-sm font-semibold sm:min-h-16 sm:px-4';

export default function SiteNavigation() {
  return (
    <header className="border-hub-line text-hub-ink border-b bg-white">
      <div className="hub-container flex flex-wrap items-center gap-x-8 sm:min-h-16">
        <Link
          href="/"
          className="text-hub-ink flex min-h-13 items-center gap-2.5 text-base font-extrabold tracking-tight sm:text-lg"
        >
          신혼부부 지원 허브
        </Link>
        <nav
          aria-label="공통 내비게이션"
          className="flex w-full flex-1 basis-full flex-wrap sm:w-auto sm:basis-auto"
        >
          {links.map(({ href, label }) => (
            <Suspense
              key={href}
              fallback={
                <Link href={href} className={linkClass}>
                  {label}
                </Link>
              }
            >
              <NavigationLink href={href} label={label} className={linkClass} />
            </Suspense>
          ))}
          <div className="ml-auto flex items-center">
            <Suspense fallback={<span aria-hidden="true" className="h-11 w-14 sm:w-20" />}>
              <AccountNavigation />
            </Suspense>
          </div>
        </nav>
      </div>
    </header>
  );
}

async function AccountNavigation() {
  const account = await getCurrentAccount();
  return account ? (
    <NavigationLink href={accountPath} label="마이페이지" className={linkClass} prefetch={false} />
  ) : (
    <LoginLink className={linkClass} />
  );
}
