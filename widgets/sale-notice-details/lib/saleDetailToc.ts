import type { SaleNotice } from '@/entities/sale-notices/model/types';

import type { TocItem } from '@/shared/ui/PageToc';

import { SaleStatus } from '../../../entities/sale-notices/model/types.ts';

/** 경쟁률과 가점은 접수가 끝난 뒤에 나온다. */
export function showsCompetition(notice: Pick<SaleNotice, 'competition'>, status: SaleStatus) {
  return status === SaleStatus.CLOSED && notice.competition !== null;
}

/** 상세 화면에 나오는 순서와 같다. 값이 없어 숨긴 구역은 빠진다. */
export function saleDetailToc(notice: Pick<SaleNotice, 'competition'>, status: SaleStatus) {
  const sections = [
    { id: 'sale-supply', label: '신혼 물량' },
    { id: 'sale-schedule', label: '접수 일정' },
    { id: 'sale-region', label: '지역' },
    ...(showsCompetition(notice, status) ? [{ id: 'sale-competition', label: '경쟁 정보' }] : []),
    { id: 'sale-eligibility', label: '소득·자산' },
    { id: 'sale-details', label: '공급 정보' },
  ];
  return [
    { id: 'notice-overview', label: '한눈에 보기' },
    ...sections.map((section, index) => ({
      ...section,
      number: String(index + 1).padStart(2, '0'),
    })),
  ] satisfies TocItem[];
}
