'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

import { loginPath } from '@/shared/lib/auth/loginPath';
import { getReturnPath } from '@/shared/lib/auth/returnPath';
import Button from '@/shared/ui/Button';

type LoginLinkProps = { className: string };

export default function LoginLink({ className }: LoginLinkProps) {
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
        로그인
      </Link>
    </Button>
  );
}
