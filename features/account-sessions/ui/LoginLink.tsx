'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';

import { loginPath } from '@/shared/lib/auth/loginPath';
import { getReturnPath } from '@/shared/lib/auth/returnPath';
import Button from '@/shared/ui/Button';

type LoginLinkProps = {
  className: string;
  /** 기본은 '로그인' 글자 */
  children?: ReactNode;
};

export default function LoginLink({ className, children = '로그인' }: LoginLinkProps) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  return (
    <Button asChild>
      <Link
        href={loginPath(getReturnPath(query ? `${pathname}?${query}` : pathname))}
        className={className}
        aria-current={pathname === '/login' ? 'page' : undefined}
        prefetch={false}
      >
        {children}
      </Link>
    </Button>
  );
}
