'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import Button from '@/shared/ui/Button';

type NavigationLinkProps = {
  href: string;
  children: ReactNode;
  className: string;
  prefetch?: false;
};

export default function NavigationLink({
  href,
  children,
  className,
  prefetch,
}: NavigationLinkProps) {
  const pathname = usePathname();
  const current = pathname === href;
  const active = href !== '/' && pathname.startsWith(`${href}/`);

  return (
    <Button asChild>
      <Link
        href={href}
        prefetch={prefetch}
        aria-current={current ? 'page' : active ? 'location' : undefined}
        className={className}
      >
        {children}
      </Link>
    </Button>
  );
}
