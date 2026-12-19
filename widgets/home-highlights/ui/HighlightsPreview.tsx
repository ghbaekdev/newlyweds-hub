import Link from 'next/link';

import { HousingSort } from '@/features/housing-filters/lib/housingSearchParams';
import { SaleSort } from '@/features/sale-filters/lib/saleSearchParams';

import { ApplicationStatus } from '@/entities/housing-notices/model/applicationStatus';
import { SaleStatus } from '@/entities/sale-notices/model/types';

import { cn } from '@/shared/lib/cn';
import Badge from '@/shared/ui/Badge';
import SectionCard from '@/shared/ui/SectionCard';

import { highlightDateLabel } from '../lib/highlightDateLabel';
import {
  HighlightKind,
  HighlightSection,
  type HomeHighlight,
  type HomeHighlightGroup,
} from '../model/types';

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

const moreClass =
  'text-hub-muted hover:text-hub-ink inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4';

/** 카드 아래에 더 보기 링크가 없을 때 목록으로 가는 길 */
function ListLinks() {
  return (
    <nav aria-label="공고 목록" className="flex flex-wrap gap-x-6 px-1">
      {lists.map(({ href, label }) => (
        <Link key={href} href={href} className={moreClass}>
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
    <p role="status" className="text-hub-muted px-1 text-sm">
      일부 공고를 불러오지 못했어요. 임대·분양 목록에서 다시 확인해 주세요.
    </p>
  );

  if (!groups?.length) {
    return (
      <SectionCard id="hub-notices" title="주택 공고" className="pb-3">
        <p className="text-hub-muted py-2 text-sm sm:px-5">
          {!groups
            ? '공고를 불러오지 못했습니다.'
            : partial
              ? '일부 공고를 불러오지 못했어요. 불러온 공고 중에는 이번 주에 마감하거나 시작하는 공고가 없어요.'
              : '이번 주에 마감하거나 시작하는 공고가 없어요.'}
        </p>
        <div className="sm:px-4">
          <ListLinks />
        </div>
      </SectionCard>
    );
  }

  const overflowing = groups.some(({ items, total }) => total > items.length);

  return [
    ...groups.map(({ section, items, total }) => {
      const { title, rentals, sales } = sections[section];
      const rest = total - items.length;
      return (
        <SectionCard key={section} id={`hub-${section}`} title={title} count={total}>
          <ul className="max-sm:divide-hub-canvas max-sm:divide-y">
            {items.map((item) => (
              <li key={item.key}>
                <HighlightRow section={section} item={item} />
              </li>
            ))}
          </ul>
          {rest > 0 && (
            <p className="border-hub-canvas text-hub-subtle flex flex-wrap items-center gap-x-4 border-t text-sm sm:mx-5 sm:mt-1">
              <span className="tabular-nums">외 {rest}건</span>
              <Link href={rentals} className={moreClass}>
                임대 공고 보기
              </Link>
              <Link href={sales} className={moreClass}>
                분양 공고 보기
              </Link>
            </p>
          )}
        </SectionCard>
      );
    }),
    ...(overflowing ? [] : [<ListLinks key="lists" />]),
    ...(missing ? [<div key="missing">{missing}</div>] : []),
  ];
}

type RowProps = { section: HighlightSection; item: HomeHighlight };

/** 날짜 칩의 색. 마감이 코앞이면 붉게, 그 밖의 마감은 파랗게, 시작과 공고일은 회색으로 둔다. */
function dateTone(section: HighlightSection, days: number) {
  if (section !== HighlightSection.CLOSING) return 'bg-hub-canvas text-hub-muted';
  return days <= URGENT_DAYS
    ? 'bg-hub-urgent-surface text-hub-urgent-ink'
    : 'bg-hub-filter-blue-surface text-hub-blue-ink';
}

/** 좁은 화면에서는 날짜 칩이 오른쪽에, 넓은 화면에서는 맨 앞 칸에 놓인다. */
function HighlightRow({ section, item }: RowProps) {
  const { text: label, countdown } = highlightDateLabel(section, item.days, item.date);
  const dated = section !== HighlightSection.NEW;

  return (
    <Link
      href={item.href}
      prefetch={false}
      className="hub-card-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:grid-cols-[5.75rem_minmax(0,1fr)_auto] sm:gap-x-4"
    >
      <span className="max-sm:col-start-2 max-sm:row-start-1">
        <span
          className={cn(
            'inline-block rounded-lg px-2.5 py-1.5 text-sm font-bold whitespace-nowrap tabular-nums',
            dateTone(section, item.days),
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
      </span>
      <span className="grid min-w-0 gap-1 max-sm:col-start-1 max-sm:row-start-1">
        <span className="leading-snug font-semibold sm:text-[1.0625rem]">{item.title}</span>
        <span className="text-hub-subtle text-[0.8125rem] sm:text-sm">
          {[item.typeLabel, item.supplier, item.location].filter(Boolean).join(' · ')}
        </span>
      </span>
      {(item.newlywed || item.desiredRegion) && (
        <span className="flex flex-wrap gap-1.5 max-sm:col-span-2 sm:max-w-44 sm:justify-end">
          {item.newlywed && (
            <Badge tone={item.kind === HighlightKind.SALE ? 'blue' : 'neutral'}>
              {item.newlywed}
            </Badge>
          )}
          {item.desiredRegion && <Badge>희망 지역</Badge>}
        </span>
      )}
    </Link>
  );
}
