'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

type Props = { children: ReactNode };

/** 자체 머리줄을 쓰는 앱 화면. 공통 내비를 그리지 않는다. */
const appScreens = ['/login', '/my-page/conditions', '/my-page/conditions/import'];

export default function SiteNavigationVisibility({ children }: Props) {
  return (
    <div
      hidden={appScreens.includes(usePathname())}
      // 지도 화면(data-map-screen)은 모바일에서 자체 머리줄을 쓴다. 주소로 고르면 미리 그린
      // 공통 껍데기와 달라지므로 CSS로 숨긴다.
      className="max-md:map-screen:hidden"
    >
      {children}
    </div>
  );
}
