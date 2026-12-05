'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

type Props = { children: ReactNode };

export default function SiteNavigationVisibility({ children }: Props) {
  return <div hidden={usePathname() === '/my-page/conditions'}>{children}</div>;
}
