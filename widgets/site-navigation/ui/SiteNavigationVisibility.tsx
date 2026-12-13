'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

type Props = { children: ReactNode };

export default function SiteNavigationVisibility({ children }: Props) {
  return (
    <div
      hidden={usePathname() === '/my-page/conditions'}
      // 지도 화면(data-map-screen)은 모바일에서 자체 머리줄을 쓴다. 주소로 고르면 미리 그린
      // 공통 껍데기와 달라지므로 CSS로 숨긴다.
      className="max-md:[body:has([data-map-screen])_&]:hidden"
    >
      {children}
    </div>
  );
}
