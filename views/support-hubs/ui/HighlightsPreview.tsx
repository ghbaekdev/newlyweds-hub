import Link from 'next/link';

import { highlightDateLabel } from '@/features/home-highlights/lib/highlightDateLabel';
import {
  HighlightKind,
  HighlightSection,
  type HomeHighlight,
  type HomeHighlightGroup,
} from '@/features/home-highlights/model/types';
import { HousingSort } from '@/features/housing-filters/lib/housingSearchParams';
import { SaleSort } from '@/features/sale-filters/lib/saleSearchParams';

import { ApplicationStatus } from '@/entities/housing-notices/model/applicationStatus';
import { SaleStatus } from '@/entities/sale-notices/model/types';

import { cn } from '@/shared/lib/cn';
import Badge from '@/shared/ui/Badge';

type Props = {
  /** null은 임대·분양 공고를 모두 불러오지 못한 경우 */
  groups: HomeHighlightGroup[] | null;
  /** 임대와 분양 가운데 한쪽을 불러오지 못했다 */
  partial?: boolean;
};

/** 이 날 수 안이면 날짜를 눈에 띄게 보여준다. */
const URGENT_DAYS = 3;

const listPath = (path: string, status: string, sort: string) =>
  `${path}?${new URLSearchParams({ status, sort })}`;

const lists = [
  { href: '/housing', label: '임대 공고 모두 보기' },
  { href: '/housing/sales', label: '분양 공고 모두 보기' },
];

/** 섹션 아래에 더 보기 링크가 없을 때 목록으로 가는 길 */
function ListLinks() {
  return (
    <nav aria-label="공고 목록" className="flex flex-wrap gap-x-6">
      {lists.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          className="hub-source-link inline-flex min-h-11 items-center text-sm font-semibold"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

const sections = {
  [HighlightSection.CLOSING]: {
    title: '마감 임박',
    event: '마감',
    rentals: listPath('/housing', ApplicationStatus.OPEN, HousingSort.DEADLINE),
    sales: listPath('/housing/sales', SaleStatus.OPEN, SaleSort.DEADLINE),
  },
  [HighlightSection.OPENING]: {
    title: '곧 접수 시작',
    event: '접수 시작',
    rentals: listPath('/housing', ApplicationStatus.UPCOMING, HousingSort.DEADLINE),
    sales: listPath('/housing/sales', SaleStatus.UPCOMING, SaleSort.DEADLINE),
  },
  [HighlightSection.NEW]: {
    title: '새로 올라온 공고',
    event: '공고',
    rentals: '/housing',
    sales: '/housing/sales',
  },
} satisfies Record<HighlightSection, object>;

export default function HighlightsPreview({ groups, partial }: Props) {
  const missing = partial && (
    <p role="status" className="text-hub-muted text-sm">
      일부 공고를 불러오지 못했어요. 임대·분양 목록에서 다시 확인해 주세요.
    </p>
  );

  if (!groups?.length) {
    return (
      <section aria-labelledby="hub-notices" className="min-w-0">
        <h2 id="hub-notices" className="hub-list-heading border-hub-line hub-row -mx-3 border-b">
          주택 공고
        </h2>
        <p className="text-hub-muted py-4 text-sm">
          {!groups
            ? '공고를 불러오지 못했습니다.'
            : partial
              ? '일부 공고를 불러오지 못했어요. 불러온 공고 중에는 이번 주에 마감하거나 시작하는 공고가 없어요.'
              : '이번 주에 마감하거나 시작하는 공고가 없어요.'}
        </p>
        <ListLinks />
      </section>
    );
  }

  const overflowing = groups.some(({ items, total }) => total > items.length);

  return [
    ...groups.map(({ section, items, total }) => {
      const { title, rentals, sales } = sections[section];
      const rest = total - items.length;
      return (
        <section key={section} aria-labelledby={`hub-${section}`} className="min-w-0">
          <h2
            id={`hub-${section}`}
            className="hub-list-heading border-hub-line hub-row -mx-3 border-b"
          >
            {title}
            <span className="text-hub-muted text-sm font-medium tabular-nums">{total}건</span>
          </h2>
          <ul className="divide-hub-line -mx-3 divide-y">
            {items.map((item) => (
              <li key={item.key}>
                <HighlightRow section={section} item={item} />
              </li>
            ))}
          </ul>
          {rest > 0 && (
            <p className="border-hub-line text-hub-muted flex flex-wrap items-center gap-x-4 border-t text-sm">
              <span className="tabular-nums">외 {rest}건</span>
              <Link href={rentals} className="hub-source-link inline-flex min-h-11 items-center">
                임대 공고 보기
              </Link>
              <Link href={sales} className="hub-source-link inline-flex min-h-11 items-center">
                분양 공고 보기
              </Link>
            </p>
          )}
        </section>
      );
    }),
    ...(overflowing ? [] : [<ListLinks key="lists" />]),
    ...(missing ? [<div key="missing">{missing}</div>] : []),
  ];
}

type RowProps = { section: HighlightSection; item: HomeHighlight };

function HighlightRow({ section, item }: RowProps) {
  const label = highlightDateLabel(section, item.days, item.date);
  const dated = section !== HighlightSection.NEW;
  const countdown = label.startsWith('D-');

  return (
    <Link
      href={item.href}
      prefetch={false}
      className="hub-row hover:bg-hub-row-hover flex flex-col gap-1 py-4 focus-visible:-outline-offset-2 sm:flex-row sm:items-baseline sm:gap-3"
    >
      <span
        className={cn(
          'shrink-0 tabular-nums sm:w-[5.25rem]',
          !dated && 'text-hub-muted font-medium',
          dated && 'font-bold',
          dated && (item.days <= URGENT_DAYS ? 'text-amber-800' : 'text-hub-accent'),
        )}
      >
        {dated ? (
          <>
            <span aria-hidden={countdown}>{label}</span>
            {countdown && (
              <span className="sr-only">
                {item.days}일 뒤 {sections[section].event}
              </span>
            )}
          </>
        ) : (
          <time dateTime={item.date}>{label}</time>
        )}
      </span>
      <span className="grid min-w-0 flex-1 gap-1">
        <span className="hub-result-title">{item.title}</span>
        <span className="text-hub-muted text-sm">
          {[item.typeLabel, item.supplier, item.location].filter(Boolean).join(' · ')}
        </span>
        {(item.newlywed || item.desiredRegion) && (
          <span className="mt-0.5 flex flex-wrap gap-1.5">
            {item.newlywed && (
              <Badge tone={item.kind === HighlightKind.SALE ? 'accent' : 'neutral'}>
                {item.newlywed}
              </Badge>
            )}
            {item.desiredRegion && <Badge>희망 지역</Badge>}
          </span>
        )}
      </span>
    </Link>
  );
}
