'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import Button from '@/shared/ui/Button';

type NavigationLinkProps = {
  href: string;
  label: string;
  className: string;
  prefetch?: false;
};

export default function NavigationLink({ href, label, className, prefetch }: NavigationLinkProps) {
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
        {(current || active) && (
          <span
            aria-hidden="true"
            className="bg-hub-accent pointer-events-none absolute inset-x-2 bottom-0 h-0.5"
          />
        )}
        <span className="relative">{label}</span>
      </Link>
    </Button>
  );
}
