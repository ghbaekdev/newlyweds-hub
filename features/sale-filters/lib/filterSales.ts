import type { SaleListItem } from '@/entities/sale-notices/model/types';

import { SaleStatus } from '../../../entities/sale-notices/model/types.ts';
import { SaleSort } from './saleSearchParams.ts';

/** 빈 문자열은 거르지 않는다는 뜻이다. 상태만 비어 있으면 마감한 공고를 뺀다. */
type Filters = {
  query: string;
  region: string;
  kind: string;
  status: string;
  newlywedOnly: boolean;
  sort: string;
};

export function filterSales(items: SaleListItem[], filters: Filters) {
  const term = filters.query.trim().toLocaleLowerCase('ko');
  const closed = filters.status === SaleStatus.CLOSED;
  return items
    .filter(
      (item) =>
        (filters.status ? item.status === filters.status : item.status !== SaleStatus.CLOSED) &&
        (!filters.region || item.regions.some((region) => region.startsWith(filters.region))) &&
        (!filters.kind || item.kind === filters.kind) &&
        (!filters.newlywedOnly || item.hasNewlywedUnits) &&
        (!term ||
          [item.title, item.kind, item.location, ...item.regions]
            .join(' ')
            .replaceAll('|', ' ')
            .toLocaleLowerCase('ko')
            .includes(term)),
    )
    .toSorted((a, b) => {
      if (filters.sort !== SaleSort.DEADLINE)
        return (b.announceDate ?? '').localeCompare(a.announceDate ?? '');
      // 마감한 공고는 마감일에 가까운 것이 가장 최근에 끝난 공고다.
      return closed
        ? (b.closesOn ?? '').localeCompare(a.closesOn ?? '')
        : (a.closesOn ?? '9999').localeCompare(b.closesOn ?? '9999');
    });
}
