import Link from 'next/link';

import { MyhomeKind } from '@/entities/housing-notices/model/types';

type Props = { current: MyhomeKind };

const tabs = [
  { kind: MyhomeKind.RENT, href: '/housing' },
  { kind: MyhomeKind.SALE, href: '/housing/sales' },
] as const;

/** 주택 공고의 임대 목록과 분양 목록을 오간다. */
export default function HousingKindTabs({ current }: Props) {
  return (
    <nav aria-label="주택 공고 종류" className="border-hub-line mb-5 flex gap-2 border-b sm:mb-6">
      {tabs.map(({ kind, href }) => (
        <Link
          key={kind}
          href={href}
          aria-current={kind === current ? 'page' : undefined}
          className="text-hub-muted hover:bg-hub-row-hover aria-[current]:border-hub-accent aria-[current]:text-hub-accent -mb-px flex min-h-12 items-center border-b-2 border-transparent px-4 font-semibold focus-visible:-outline-offset-2"
        >
          {kind}
        </Link>
      ))}
    </nav>
  );
}
