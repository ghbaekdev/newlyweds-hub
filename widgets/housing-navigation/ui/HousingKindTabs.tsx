import Link from 'next/link';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

const HousingTab = { RENT: MyhomeKind.RENT, SALE: MyhomeKind.SALE } as const;
type HousingTab = (typeof HousingTab)[keyof typeof HousingTab];

type Props = { current: HousingTab };

const tabs = [
  { tab: HousingTab.RENT, href: '/housing' },
  { tab: HousingTab.SALE, href: '/housing/sales' },
] as const;

/** 주택 공고의 임대 목록과 분양 목록을 오간다. 지도는 공통 내비게이션에 있다. */
export default function HousingKindTabs({ current }: Props) {
  return (
    <nav
      aria-label="주택 공고 종류"
      className="bg-hub-line grid w-full grid-cols-2 gap-1 rounded-[0.875rem] p-1 max-sm:-mx-1 max-sm:w-[calc(100%+0.5rem)] sm:w-52"
    >
      {tabs.map(({ tab, href }) => (
        <Link
          key={tab}
          href={href}
          aria-current={tab === current ? 'page' : undefined}
          className="text-hub-muted hover:text-hub-ink aria-[current]:text-hub-ink flex min-h-11 items-center justify-center rounded-[0.625rem] font-semibold focus-visible:-outline-offset-2 aria-[current]:bg-white aria-[current]:font-bold"
        >
          {tab}
        </Link>
      ))}
    </nav>
  );
}
