'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { formatManwon } from '@/entities/sale-notices/lib/formatSale';
import { SaleStatus } from '@/entities/sale-notices/model/types';
import type { SaleListItem } from '@/entities/sale-notices/model/types';

import Badge from '@/shared/ui/Badge';
import Button from '@/shared/ui/Button';
import SearchForm from '@/shared/ui/SearchForm';
import Select, { SelectItem } from '@/shared/ui/Select';

import { filterSales } from '../lib/filterSales';
import {
  NEWLYWED_ON,
  saleKinds,
  saleProvinces,
  saleSearchParams,
  SaleSort,
  saleStatuses,
} from '../lib/saleSearchParams';
import type { SaleViewKey } from '../lib/saleSearchParams';

type Props = { sales: SaleListItem[] };

const PATH = '/housing/sales';

const fields: { key: SaleViewKey; label: string; all: string; options: string[] }[] = [
  { key: 'region', label: '지역', all: '지역', options: saleProvinces },
  { key: 'kind', label: '유형', all: '유형', options: saleKinds },
  { key: 'status', label: '접수 상태', all: '접수 예정·접수 중', options: saleStatuses },
];

export default function SaleNoticeList({ sales }: Props) {
  const router = useRouter();
  const view = saleSearchParams(useSearchParams());
  const filters = {
    query: view.get('q') ?? '',
    region: view.get('region') ?? '',
    kind: view.get('kind') ?? '',
    status: view.get('status') ?? '',
    newlywedOnly: view.get('newlywed') === NEWLYWED_ON,
    sort: view.get('sort') ?? SaleSort.LATEST,
  };
  const visible = filterSales(sales, filters);
  const filtered = [...view.keys()].some((key) => key !== 'sort');

  function replaceView(next: URLSearchParams) {
    router.replace(next.size ? `${PATH}?${next}` : PATH, { scroll: false });
  }

  function changeView(key: SaleViewKey, value: string) {
    const next = new URLSearchParams(view);
    if (value) next.set(key, value);
    else next.delete(key);
    replaceView(next);
  }

  function resetFilters() {
    const sort = view.get('sort');
    replaceView(new URLSearchParams(sort ? { sort } : {}));
  }

  return (
    <div className="grid min-w-0 gap-3">
      <SearchForm
        destinations={[{ href: PATH, title: '분양 공고 검색', label: '공고명, 지역 검색' }]}
        query={filters.query}
        className="hub-catalog-search"
        appearance="soft"
      />
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {fields.map(({ key, label, all, options }) => (
          <Select
            key={key}
            aria-label={label}
            appearance="filter"
            highlighted={view.has(key)}
            value={view.get(key) ?? ''}
            onValueChange={(next) => changeView(key, next)}
          >
            <SelectItem value="">{all}</SelectItem>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </Select>
        ))}
        <Button
          type="button"
          aria-pressed={filters.newlywedOnly}
          onClick={() => changeView('newlywed', filters.newlywedOnly ? '' : NEWLYWED_ON)}
          className="bg-hub-filter-surface hover:bg-hub-filter-hover aria-pressed:bg-hub-filter-blue-surface aria-pressed:text-hub-filter-blue aria-pressed:hover:bg-hub-filter-blue-hover min-h-11 cursor-pointer rounded-[7px] px-2 text-base font-semibold sm:px-3 sm:text-sm"
        >
          신혼 물량 있는 공고만
        </Button>
        {filtered && (
          <Button
            type="button"
            onClick={resetFilters}
            variant="reset"
            className="text-hub-muted min-h-11 px-2 text-sm"
          >
            필터 초기화
          </Button>
        )}
      </div>
      <section className="hub-catalog-results" aria-labelledby="sales-heading">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h2 id="sales-heading" className="hub-list-heading">
            공고 목록{' '}
            <span className="text-hub-muted text-sm font-medium tabular-nums" aria-live="polite">
              {visible.length}건
            </span>
          </h2>
          <Select
            aria-label="공고 정렬"
            appearance="custom"
            className="text-hub-muted hover:bg-hub-filter-surface min-h-11 rounded-md px-2 text-sm font-semibold [&_svg]:size-3"
            value={filters.sort}
            onValueChange={(value) => changeView('sort', value === SaleSort.LATEST ? '' : value)}
          >
            <SelectItem value={SaleSort.LATEST}>최신순</SelectItem>
            <SelectItem value={SaleSort.DEADLINE}>
              {filters.status === SaleStatus.CLOSED ? '최근마감순' : '마감임박순'}
            </SelectItem>
          </Select>
        </div>
        {visible.length === 0 && (
          <div
            className="border-hub-line grid justify-items-center gap-3 border-t px-4 py-12 text-center text-sm"
            role="status"
          >
            <p className="font-semibold">
              {filtered
                ? '조건에 맞는 공고가 없어요.'
                : '지금 접수 중이거나 예정인 분양 공고가 없어요.'}
            </p>
            {filtered && (
              <Button type="button" variant="secondary" className="min-h-11" onClick={resetFilters}>
                필터 초기화
              </Button>
            )}
          </div>
        )}
        <ul className="hub-results empty:hidden">
          {visible.map((sale) => (
            <li key={sale.href} className="hover:bg-hub-row-hover focus-within:bg-hub-row-hover">
              <Link
                href={`${sale.href}${view.size ? `?${view}` : ''}`}
                prefetch={false}
                className="grid min-w-0 items-start gap-2 py-4 focus-visible:-outline-offset-2 lg:grid-cols-[minmax(0,1fr)_minmax(10rem,13rem)] lg:gap-x-5"
              >
                <SaleOverview sale={sale} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

type SaleOverviewProps = { sale: SaleListItem };

function SaleOverview({ sale }: SaleOverviewProps) {
  return (
    <>
      <div className="grid min-w-0 gap-1">
        <h3 className="hub-result-title">
          {sale.title}
          {sale.isNew && (
            <Badge tone="new" className="relative -top-px ml-1.5 inline-block align-middle">
              NEW
            </Badge>
          )}
        </h3>
        <p className="text-hub-muted text-sm tabular-nums">
          {[
            sale.kind,
            sale.location,
            sale.totalUnits !== null && `${sale.totalUnits.toLocaleString('ko-KR')}세대`,
            sale.minPriceManwon !== null && `${formatManwon(sale.minPriceManwon)}~`,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {sale.newlywed && <p className="text-sm tabular-nums">{sale.newlywed}</p>}
        {sale.marks.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1.5">
            {sale.marks.map((mark) => (
              <Badge key={mark} tone="accent">
                {mark}
              </Badge>
            ))}
          </p>
        )}
      </div>
      <div className="text-hub-muted flex flex-wrap gap-x-2 gap-y-0.5 text-sm tabular-nums">
        <span className="text-hub-ink w-full font-semibold">{sale.status}</span>
        {sale.schedule.map((text) => (
          <span key={text}>{text}</span>
        ))}
      </div>
    </>
  );
}
