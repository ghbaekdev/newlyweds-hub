import Link from 'next/link';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

export const HousingTab = { RENT: MyhomeKind.RENT, SALE: MyhomeKind.SALE, MAP: '지도' } as const;
export type HousingTab = (typeof HousingTab)[keyof typeof HousingTab];

type Props = { current: HousingTab };

const tabs = [
  { tab: HousingTab.RENT, href: '/housing' },
  { tab: HousingTab.SALE, href: '/housing/sales' },
  { tab: HousingTab.MAP, href: '/housing/map' },
] as const;

/** 주택 공고의 임대 목록, 분양 목록, 지도를 오간다. */
export default function HousingKindTabs({ current }: Props) {
  return (
    <nav aria-label="주택 공고 종류" className="border-hub-line mb-5 flex gap-2 border-b sm:mb-6">
      {tabs.map(({ tab, href }) => (
        <Link
          key={tab}
          href={href}
          aria-current={tab === current ? 'page' : undefined}
          className="text-hub-muted hover:bg-hub-row-hover aria-[current]:border-hub-accent aria-[current]:text-hub-accent -mb-px flex min-h-12 items-center border-b-2 border-transparent px-4 font-semibold focus-visible:-outline-offset-2"
        >
          {tab}
        </Link>
      ))}
    </nav>
  );
}
